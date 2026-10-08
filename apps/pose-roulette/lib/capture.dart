import 'dart:async';
import 'dart:io';
import 'dart:math';
import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_mlkit_pose_detection/google_mlkit_pose_detection.dart' as mlpose;
import 'package:google_mlkit_selfie_segmentation/google_mlkit_selfie_segmentation.dart' as mlseg;
import 'domain.dart';
import 'guide.dart';
import 'articulated_mesh.dart';
import 'native.dart';
import 'pose_fit.dart';
import 'joint_detail.dart';
import 'silhouette_fit.dart';
import 'tracking.dart';
import 'preparation_job.dart';
import 'manual_mask_commit.dart';
import 'manual_mask_validation.dart';
import 'camera_lifecycle.dart';
import 'camera_frame_geometry.dart';
import 'camera_capture_completion.dart';

class CapturePage extends StatefulWidget{
  const CapturePage({super.key,required this.deck,required this.pose,required this.draw,required this.initialMirror});
  final Deck deck;final Pose pose;final Draw? draw;final bool initialMirror;
  @override State<CapturePage> createState()=>_CapturePageState();
}
class _CapturePageState extends State<CapturePage> with WidgetsBindingObserver{
  CameraController? controller;List<CameraDescription> cameras=[];int cameraIndex=0,maskGeneration=0;
  final cameraLifecycle=CameraLifecycle();
  int get generation=>cameraLifecycle.generation;
  ui.Image? source,mask;bool opening=false,shooting=false,maskBusy=false,mirror=false;
  final mlpose.PoseDetector livePose=mlpose.PoseDetector(options:mlpose.PoseDetectorOptions(
    mode:mlpose.PoseDetectionMode.stream,model:mlpose.PoseDetectionModel.base));
  final mlseg.SelfieSegmenter liveSegment=mlseg.SelfieSegmenter(
    mode:mlseg.SegmenterMode.stream,enableRawSizeMask:true);
  bool poseInFlight=false,silhouetteInFlight=false;int lastPoseMs=0,lastSilhouetteMs=0;
  int lastPoseEvidenceMs=0,lastSilhouetteEvidenceMs=0,guideEvidenceRevision=0;
  final tracking=EvidenceTracker();
  ManualMaskCommit? manualCommit;
  Size guideViewport=Size.zero;
  FitResult? fit;SilhouetteStats? referenceSilhouette;SilhouetteMatch? silhouetteMatch;
  Map<String,PosePoint> livePoints={};
  bool guideBypass=false,autoAlign=true,adaptiveGuide=true,manualAlignment=false;int guideWaitSeconds=0;Timer? guideTicker;
  String coachMode='standard',loadedMaskPath='';
  double x=0,y=0,scale=1,angle=0,opacity=.28,dim=.35,blur=5;
  double baseScale=1,baseAngle=0,zoom=1,minZoom=1,maxZoom=1,exposure=0,minExposure=0,maxExposure=0;
  Offset focal=Offset.zero;String mode='outline',message='Starting native camera…';int timer=0,countdown=0;
  FlashMode flash=FlashMode.off;StreamSubscription<MethodCall>? subscription;
  @override void initState(){
    super.initState();mirror=widget.initialMirror;WidgetsBinding.instance.addObserver(this);
    widget.deck.addListener(syncPreparedAssets);
    subscription=Native.events.stream.listen((e){if(e.method=='shutter')capture();});
    guideTicker=Timer.periodic(const Duration(seconds:1),(_){
      if(!mounted)return;
      final now=DateTime.now().millisecondsSinceEpoch;
      setState((){
        if(mask==null&&!guideBypass)guideWaitSeconds++;
        if(now-lastPoseEvidenceMs>1200){fit=null;livePoints={};}
        if(now-lastSilhouetteEvidenceMs>1200)silhouetteMatch=null;
        tracking.advance(now);
      });
    });
    Native.cameraActive(true);initialize();
  }
  Future<void> initialize()async{
    try{
      final decoded=await pictureFile(widget.pose.path);
      if(!mounted){decoded.dispose();return;}
      source=decoded;
      await syncPreparedAssets();
      if(!mounted)return;
      cameras=await availableCameras();
      if(!mounted)return;
      if(cameras.isEmpty)throw StateError('No camera was reported by the device.');
      final back=cameras.indexWhere((c)=>c.lensDirection==CameraLensDirection.back);cameraIndex=max(0,back);
      if(mounted)await openCamera();
    }catch(e){if(mounted)setState(()=>message='Camera unavailable: $e. Go back to attach a stock-camera original.');}
  }
  Future<void> disposeCameraQuietly(CameraController camera)async{
    try{await camera.dispose();}catch(_){/* The owner is already invalidated. */}
  }
  Future<void> openCamera()async{
    if(cameras.isEmpty||!mounted||!cameraLifecycle.foreground)return;final token=cameraLifecycle.begin();
    setState((){opening=true;fit=null;livePoints={};silhouetteMatch=null;tracking.reset();});
    final old=controller;controller=null;
    try{await old?.dispose();}
    catch(e){
      if(mounted&&cameraLifecycle.owns(token))setState((){opening=false;message='Could not release the previous camera: $e';});
      return;
    }
    if(!mounted||!cameraLifecycle.owns(token))return;
    final next=CameraController(cameras[cameraIndex],ResolutionPreset.max,enableAudio:false,
      imageFormatGroup:Platform.isAndroid?ImageFormatGroup.nv21:ImageFormatGroup.bgra8888);
    try{
      await next.initialize();
      if(!mounted||!cameraLifecycle.owns(token)){await disposeCameraQuietly(next);return;}
      await next.setFlashMode(FlashMode.off);
      final limits=await Future.wait([next.getMinZoomLevel(),next.getMaxZoomLevel(),next.getMinExposureOffset(),next.getMaxExposureOffset()]);
      if(!mounted||!cameraLifecycle.owns(token)){await disposeCameraQuietly(next);return;}
      setState((){
        controller=next;minZoom=limits[0];maxZoom=min(limits[1],12);zoom=1.0.clamp(minZoom,maxZoom);
        minExposure=limits[2];maxExposure=limits[3];exposure=0;flash=FlashMode.off;
        message='Native still capture · maximum requested resolution. This is not a video-frame screenshot.';
      });
      await next.setZoomLevel(zoom);
      if(!mounted||!cameraLifecycle.owns(token)){await disposeCameraQuietly(next);return;}
      await next.startImageStream((image)=>onPoseFrame(next,image,token));
      // Suspension or camera switching can happen while the plugin starts its stream.
      if(!mounted||!cameraLifecycle.owns(token))await disposeCameraQuietly(next);
    }catch(e){await disposeCameraQuietly(next);if(mounted&&generation==token)setState(()=>message='Could not start this camera: $e');}
    finally{if(mounted&&generation==token)setState(()=>opening=false);}
  }
  @override void didChangeAppLifecycleState(AppLifecycleState state){
    if(state==AppLifecycleState.resumed){cameraLifecycle.resume();}
    else{cameraLifecycle.suspend();}
    final c=controller;
    if(!cameraLifecycle.foreground){
      // Invalidate initialization even before a controller has been published.
      // Its completion disposes its own controller instead of starting a stream.
      controller=null;if(c!=null)unawaited(disposeCameraQuietly(c));if(mounted)setState((){opening=false;fit=null;livePoints={};silhouetteMatch=null;tracking.reset();message='Camera paused.';});
    }else if(state==AppLifecycleState.resumed&&controller==null&&!opening&&!shooting&&cameras.isNotEmpty){openCamera();}
  }
  @override void dispose(){
    final manual=widget.pose.prep.job;
    if(manual!=null&&manual.active&&identical(manualCommit?.job,manual)){
      manualCommit?.rollback();
      manual.finish('cancelled',DateTime.now().millisecondsSinceEpoch);
      persistManualTerminal(manual);
    }
    cameraLifecycle.dispose();maskGeneration++;WidgetsBinding.instance.removeObserver(this);widget.deck.removeListener(syncPreparedAssets);subscription?.cancel();guideTicker?.cancel();
    final c=controller;
    Native.cameraActive(false);if(c!=null)unawaited(disposeCameraQuietly(c));livePose.close();liveSegment.close();source?.dispose();mask?.dispose();super.dispose();
  }
  void invalidateGuideEvidence(){
    guideEvidenceRevision++;
    fit=null;livePoints={};silhouetteMatch=null;tracking.reset();
    lastPoseEvidenceMs=0;lastSilhouetteEvidenceMs=0;
  }
  void toggleGuideMirror()=>setState((){mirror=!mirror;invalidateGuideEvidence();});
  void setGuideScale(double value)=>setState((){
    if(scale==value)return;
    scale=value;manualAlignment=true;invalidateGuideEvidence();
  });
  void setGuideAngle(double value)=>setState((){
    if(angle==value)return;
    angle=value;manualAlignment=true;invalidateGuideEvidence();
  });
  void resetGuideAlignment()=>setState((){
    x=0;y=0;scale=1;angle=0;manualAlignment=false;invalidateGuideEvidence();
  });
  void report(Object e){if(mounted)ScaffoldMessenger.of(context).showSnackBar(SnackBar(content:Text('$e')));}
  Future<void> capture()async{
    final c=controller;if(c==null||!c.value.isInitialized||shooting||opening)return;
    setState(()=>shooting=true);final token=generation;var saved=false;
    try{
      for(var remaining=timer;remaining>0;remaining--){
        if(!mounted||generation!=token)return;setState(()=>countdown=remaining);await Future<void>.delayed(const Duration(seconds:1));
      }
      if(!mounted||generation!=token)return;setState(()=>countdown=0);HapticFeedback.mediumImpact();
      if(c.value.isStreamingImages)await c.stopImageStream();
      if(!mounted||!cameraLifecycle.owns(token))return;
      final file=await c.takePicture();
      await completeCapturedPhoto(
        preserve:()=>widget.deck.keepShot(file.path,widget.pose,widget.draw),
        owns:()=>mounted&&cameraLifecycle.owns(token),
        publish:(shot)=>Navigator.pop(context,shot));
      saved=true;
    }catch(e){report(e);}
    finally{
      if(!saved&&mounted&&generation==token&&controller==c&&c.value.isInitialized&&!c.value.isStreamingImages){
        try { await c.startImageStream((image)=>onPoseFrame(c,image,token)); }
        catch(e){report(e);}
      }
      if(mounted){
        setState((){shooting=false;countdown=0;});
        if((!saved||!cameraLifecycle.owns(token))&&cameraLifecycle.foreground&&controller==null&&!opening&&cameras.isNotEmpty)await openCamera();
      }
    }
  }
  Future<void> syncPreparedAssets()async{
    if(maskBusy)return;
    final manualGeneration=maskGeneration;
    final path=widget.pose.maskPath;
    if(path==null||path==loadedMaskPath||!await File(path).exists())return;
    ui.Image? owned;
    try{
      final fresh=await pictureFile(path,maxSide:1280);
      owned=fresh;
      final rgba=await fresh.toByteData(format:ui.ImageByteFormat.rawRgba);
      final stats=rgba==null?null:SilhouetteStats.fromRgba(rgba.buffer.asUint8List(),fresh.width,fresh.height,stride:2);
      if(!mounted||maskBusy||manualGeneration!=maskGeneration||widget.pose.maskPath!=path)return;
      final old=mask;setState((){mask=fresh;referenceSilhouette=stats;loadedMaskPath=path;
        tracking.reset();fit=null;livePoints={};silhouetteMatch=null;if(!guideBypass)mode='outline';
        message=widget.pose.prep.quality=='native-quality'?'Detailed local guide ready.':'Fast guide ready; quality refinement continues in the background.';});owned=null;old?.dispose();
    }catch(_){}finally{owned?.dispose();}
  }

  mlpose.InputImage? inputFromCamera(CameraController c,CameraImage image){
    var sensor=c.description.sensorOrientation;
    if(Platform.isAndroid){
      const orientations=<DeviceOrientation,int>{
        DeviceOrientation.portraitUp:0,DeviceOrientation.landscapeLeft:90,
        DeviceOrientation.portraitDown:180,DeviceOrientation.landscapeRight:270};
      final compensation=orientations[c.value.deviceOrientation]??0;
      sensor=c.description.lensDirection==CameraLensDirection.front
        ?(sensor+compensation)%360:(sensor-compensation+360)%360;
    }
    final rotation=mlpose.InputImageRotationValue.fromRawValue(sensor);
    final format=mlpose.InputImageFormatValue.fromRawValue(image.format.raw);
    if(rotation==null||format==null||image.planes.length!=1)return null;
    if(Platform.isAndroid&&format!=mlpose.InputImageFormat.nv21)return null;
    if(Platform.isIOS&&format!=mlpose.InputImageFormat.bgra8888)return null;
    final plane=image.planes.first;
    return mlpose.InputImage.fromBytes(bytes:plane.bytes,metadata:mlpose.InputImageMetadata(
      size:Size(image.width.toDouble(),image.height.toDouble()),rotation:rotation,
      format:format,bytesPerRow:plane.bytesPerRow));
  }

  Future<void> _onSilhouetteFrame(mlseg.InputImage input,int token)async{
    if(silhouetteInFlight||shooting||coachMode=='off'||generation!=token||!mounted)return;
    final ref=referenceSilhouette;if(ref==null)return;
    final evidenceRevision=guideEvidenceRevision;
    final now=DateTime.now().millisecondsSinceEpoch;if(now-lastSilhouetteMs<220)return;
    silhouetteInFlight=true;lastSilhouetteMs=now;
    try{
      final result=await liveSegment.processImage(input);
      if(!mounted||generation!=token||guideEvidenceRevision!=evidenceRevision||!identical(referenceSilhouette,ref))return;
      if(DateTime.now().millisecondsSinceEpoch-now>1200){setState(()=>silhouetteMatch=null);return;}
      if(result==null){setState((){silhouetteMatch=null;tracking.observeMask(frameAt:now,now:DateTime.now().millisecondsSinceEpoch,reliable:false);});return;}
      final stats=SilhouetteStats.fromConfidence(result.confidences,result.width,result.height,stride:2);
      if(stats==null){if(mounted)setState((){silhouetteMatch=null;tracking.observeMask(frameAt:now,now:DateTime.now().millisecondsSinceEpoch,reliable:false);});return;}
      final match=compareSilhouettes(ref,stats);
      if(!mounted||generation!=token)return;
      setState((){
        silhouetteMatch=match;
        lastSilhouetteEvidenceMs=now;
        tracking.observeMask(frameAt:now,now:DateTime.now().millisecondsSinceEpoch,reliable:match.reliable);
        if(tracking.state!=TrackingState.search&&tracking.shapeAvailable(DateTime.now().millisecondsSinceEpoch)&&match.reliable&&autoAlign&&!manualAlignment&&(fit==null||widget.pose.prep.landmarks.isEmpty)){
          x=(x*.80+match.dx*.20).clamp(-.45,.45);
          y=(y*.80+match.dy*.20).clamp(-.45,.45);
          scale=(scale*.82+match.scale*.18).clamp(.35,2.5);
          angle=angle*.82+match.rotation*.18;
        }
      });
    }catch(_){if(mounted&&generation==token&&guideEvidenceRevision==evidenceRevision&&identical(referenceSilhouette,ref))setState((){silhouetteMatch=null;tracking.observeMask(frameAt:now,now:DateTime.now().millisecondsSinceEpoch,reliable:false);});}
    finally{silhouetteInFlight=false;}
  }

  Future<void> onPoseFrame(CameraController c,CameraImage image,int token)async{
    if(shooting||coachMode=='off'||generation!=token||!mounted)return;
    final input=inputFromCamera(c,image);if(input==null)return;
    unawaited(_onSilhouetteFrame(input,token));
    if(poseInFlight)return;
    final evidenceRevision=guideEvidenceRevision;
    final now=DateTime.now().millisecondsSinceEpoch;if(now-lastPoseMs<115)return;
    poseInFlight=true;lastPoseMs=now;
    try{
      final results=await livePose.processImage(input);
      if(!mounted||generation!=token||guideEvidenceRevision!=evidenceRevision)return;
      if(DateTime.now().millisecondsSinceEpoch-now>1200){setState((){fit=null;livePoints={};});return;}
      if(results.isEmpty){setState((){fit=null;livePoints={};tracking.observePose(frameAt:now,now:DateTime.now().millisecondsSinceEpoch,reliable:false);});return;}
      final pose=results.first;
      final frame=poseFrameSize(image.width,image.height,input.metadata!.rotation.rawValue);
      final logicalW=frame.width,logicalH=frame.height;
      final points=<String,PosePoint>{};
      for(final landmark in pose.landmarks.values){
        if(!landmark.x.isFinite||!landmark.y.isFinite||!landmark.z.isFinite||
            !landmark.likelihood.isFinite||landmark.likelihood<0||landmark.likelihood>1)continue;
        var nx=(landmark.x/logicalW).clamp(-.5,1.5),ny=(landmark.y/logicalH).clamp(-.5,1.5);
        if(c.description.lensDirection==CameraLensDirection.front)nx=1-nx;
        points[landmark.type.name]=PosePoint(nx,ny,landmark.z/max(logicalW,logicalH),landmark.likelihood.clamp(0,1));
      }
      final reference=source;
      final target=reference==null? <String,PosePoint>{}:transformReference(widget.pose.prep.landmarks,
        x:x,y:y,scale:scale,angle:angle,mirror:mirror,
        previewMirror:controller?.description.lensDirection==CameraLensDirection.front,
        sourceWidth:reference.width.toDouble(),sourceHeight:reference.height.toDouble(),
        viewportWidth:guideViewport.width,viewportHeight:guideViewport.height);
      final result=target.isEmpty?null:comparePoses(target,points);
      setState((){livePoints=points;fit=result;lastPoseEvidenceMs=now;
        tracking.observePose(frameAt:now,now:DateTime.now().millisecondsSinceEpoch,
          reliable:result!=null&&result.visible>=6&&result.perJoint.isNotEmpty);
      });
    }catch(_){if(mounted&&generation==token&&guideEvidenceRevision==evidenceRevision)setState((){fit=null;livePoints={};tracking.observePose(frameAt:now,now:DateTime.now().millisecondsSinceEpoch,reliable:false);});}
    finally{poseInFlight=false;}
  }

  Future<void> buildMask({Rect? crop})async{
    if(source==null||maskBusy)return;final token=++maskGeneration;
    final job=manualJob(token);
    setState((){maskBusy=true;message=Platform.isIOS?'Apple Vision is finding the person locally…':'Native subject segmentation is finding the person locally…';});
    try{
      await _buildMaskAttempt(crop,token,job).timeout(const Duration(seconds:30));
    }catch(e){
      if(mounted&&token==maskGeneration){
        maskGeneration++;manualCommit?.rollback();job.finish(mask==null?'failed':'ready-with-warning',DateTime.now().millisecondsSinceEpoch);
        persistManualTerminal(job);
        setState(()=>message=e is TimeoutException?'Taking longer than usual. Retry or continue without guide.':'AI mask failed: $e. Previous guide retained; Edit remains available.');
      }
    }finally{if(mounted&&(token==maskGeneration||job.terminalState!=null))setState(()=>maskBusy=false);}
  }
  PreparationJob manualJob(int token){
    // Explicit replacement owns this guide before any asynchronous work.
    final now=DateTime.now().millisecondsSinceEpoch;
    final job=PreparationJob(jobId:'manual-${uniqueId()}',generation:token,
      sourceRevision:widget.pose.path,startedAt:now,deadline:now+30000,
      attempt:(widget.pose.prep.job?.attempt??0)+1,stage:'manual-segmentation');
    widget.pose.prep.job=job;manualCommit=ManualMaskCommit(widget.pose,job);manualCommit!.claim();return job;
  }
  void persistManualTerminal(PreparationJob job){
    if(!identical(widget.pose.prep.job,job)||job.active||!widget.deck.poses.contains(widget.pose))return;
    // save() takes its snapshot synchronously and serializes writes. Any pending
    // candidate snapshot is followed by this restored-path terminal snapshot.
    unawaited(widget.deck.save().timeout(const Duration(seconds:5)).catchError((Object error){
      if(mounted&&identical(widget.pose.prep.job,job)){
        setState(()=>message='Guide processing ended; recovery metadata was not confirmed saved. $error');
      }
    }));
  }
  void checkManual(int token,PreparationJob job){
    if(!mounted||token!=maskGeneration||!widget.deck.poses.contains(widget.pose)||
        !identical(widget.pose.prep.job,job)||!job.active||job.overBudget(DateTime.now().millisecondsSinceEpoch)){
      throw TimeoutException('Manual guide attempt ended.');
    }
  }
  Future<void> _buildMaskAttempt(Rect? crop,int token,PreparationJob job)async{
    final scratch=<File>[];
    ui.Image? owned;
    try{
      var input=widget.pose.path;
      if(crop!=null){
        final s=source!,r=Rect.fromLTWH(crop.left*s.width,crop.top*s.height,crop.width*s.width,crop.height*s.height);
        final recorder=ui.PictureRecorder();Canvas(recorder).drawImageRect(s,r,Rect.fromLTWH(0,0,r.width,r.height),Paint());
        final picture=recorder.endRecording();late final ui.Image im;
        try{im=await picture.toImage(max(1,r.width.round()),max(1,r.height.round()));}finally{picture.dispose();}
        final file=File('${widget.deck.root}/crop-${uniqueId()}.png');scratch.add(file);
        try{await file.writeAsBytes(await pngBytes(im));}finally{im.dispose();}input=file.path;
      }
      final file=File('${widget.deck.root}/mask-work-${uniqueId()}.png');scratch.add(file);
      checkManual(token,job);
      await Native.matte(input,file.path,quality:'quality');
      checkManual(token,job);
      var result=await pictureFile(file.path,maxSide:1280);owned=result;
      checkManual(token,job);
      if(crop!=null){
        final s=source!,factor=min(1.0,1280/max(s.width,s.height)),w=(s.width*factor).round(),h=(s.height*factor).round();
        final recorder=ui.PictureRecorder();Canvas(recorder).drawImageRect(result,
          Rect.fromLTWH(0,0,result.width.toDouble(),result.height.toDouble()),
          Rect.fromLTWH(crop.left*w,crop.top*h,crop.width*w,crop.height*h),Paint());
        final picture=recorder.endRecording();late final ui.Image full;
        try{full=await picture.toImage(w,h);}finally{picture.dispose();}
        result.dispose();result=full;owned=full;
      }
      final bytes=await pngBytes(result);
      checkManual(token,job);
      await _publishManual(bytes,result,token,job);
      owned=null;
      if(mounted)setState(()=>message='Local person mask ready. Check hands, clothing and gaps; Edit can correct mistakes.');
    }
    finally{
      owned?.dispose();
      // This finally belongs to the underlying attempt, not its timeout wrapper:
      // uncancelled native writes finish before their scratch files are deleted.
      for(final f in scratch){try{if(await f.exists())await f.delete();}catch(_) {}}
    }
  }
  Future<void> _publishManual(Uint8List bytes,ui.Image image,int token,PreparationJob job)async{
    checkManual(token,job);job.enter('manual-cache-write',DateTime.now().millisecondsSinceEpoch);
    final rgba=await image.toByteData(format:ui.ImageByteFormat.rawRgba);
    checkManual(token,job);
    if(rgba==null)throw const FormatException('The corrected guide could not be read. Retry Edit.');
    final raw=rgba.buffer.asUint8List(rgba.offsetInBytes,rgba.lengthInBytes);
    validateManualMask(raw,image.width,image.height);
    final stats=SilhouetteStats.fromRgba(raw,image.width,image.height,stride:2);
    final file=File('${widget.deck.root}/${widget.pose.id}-manual-${uniqueId()}.png');
    final commit=manualCommit!;
    try{
      await file.writeAsBytes(bytes,flush:true);
      checkManual(token,job);commit.stage(file.path);
      await widget.deck.save();checkManual(token,job);
      commit.confirm();
      job.finish('ready',DateTime.now().millisecondsSinceEpoch,revision:token);
      persistManualTerminal(job);
      final old=mask;setState((){mask=image;referenceSilhouette=stats;loadedMaskPath=file.path;mode='outline';tracking.reset();fit=null;livePoints={};silhouetteMatch=null;});old?.dispose();
    }catch(_){
      if(commit.rollback())persistManualTerminal(job);
      rethrow;
    }finally{
      if(!commit.confirmed&&widget.pose.maskPath!=file.path){
        try{if(await file.exists())await file.delete();}catch(_){}
      }
    }
  }
  Future<void> edit()async{
    final s=source;if(s==null||maskBusy)return;
    // Refinement may replace/dispose the capture page's mask while this route
    // is open. The editor retains its own handles through the pop transition.
    final editor=MaskEditor.snapshot(source:s,mask:mask);
    final result=await Navigator.push<MaskEditResult>(context,MaterialPageRoute(builder:(_)=>editor));
    if(!mounted||result==null)return;
    if(result.crop!=null){await buildMask(crop:result.crop);return;}
    if(result.png!=null){
      // Claim ownership before asynchronous cache writes so background workers
      // cannot replace this correction between setMask and the quality flag.
      final token=++maskGeneration,job=manualJob(token);
      setState(()=>maskBusy=true);
      Future<void> attempt()async{
        final image=await decodePicture(result.png!,maxSide:1280);var published=false;
        try{checkManual(token,job);await _publishManual(result.png!,image,token,job);published=true;}
        finally{if(!published)image.dispose();}
      }
      try{
        await attempt().timeout(const Duration(seconds:30));
        if(mounted&&token==maskGeneration)setState(()=>message='Your corrected mask is saved with the reference.');
      }catch(e){
        if(mounted&&token==maskGeneration){maskGeneration++;manualCommit?.rollback();job.finish(mask==null?'failed':'ready-with-warning',DateTime.now().millisecondsSinceEpoch);
          persistManualTerminal(job);
          setState(()=>message='Correction was not confirmed saved. Previous guide retained. Retry Edit. $e');}
      }finally{if(mounted&&(token==maskGeneration||job.terminalState!=null))setState(()=>maskBusy=false);}
    }
  }
  Widget range(String title,double value,double low,double high,ValueChanged<double> change)=>Row(children:[
    SizedBox(width:82,child:Text(title)),Expanded(child:Slider(value:value.clamp(low,high),min:low,max:high,
      label:value.toStringAsFixed(1),onChanged:change))]);
  Widget controls()=>SingleChildScrollView(key:const ValueKey('capture-controls-scroll'),padding:const EdgeInsets.fromLTRB(14,4,14,12),child:Column(children:[
    Text(message,textAlign:TextAlign.center,style:Theme.of(context).textTheme.bodySmall),
    const SizedBox(height:8),
    LayoutBuilder(builder:(context,constraints){
      final style=Theme.of(context).textTheme.labelLarge??const TextStyle(fontSize:14);
      final scaledFont=MediaQuery.textScalerOf(context).scale(style.fontSize??14);
      // A responsive policy, not an estimate of Flutter's intrinsic button
      // widths: its default padding scales and segments share equal widths.
      // Preserve the compact selector at normal 320px portrait width; give
      // larger labels vertical space in the existing controls scroll area.
      final useHorizontal=constraints.maxWidth>=280*(scaledFont/14);
      return SegmentedButton<String>(direction:useHorizontal?Axis.horizontal:Axis.vertical,segments:const [
      ButtonSegment(value:'minimal',label:Text('Minimal')),
      ButtonSegment(value:'standard',label:Text('Standard')),
      ButtonSegment(value:'coach',label:Text('Coach')),
      ButtonSegment(value:'off',label:Text('Off'))],
      selected:{coachMode},onSelectionChanged:(s)=>setState((){coachMode=s.first;tracking.reset();fit=null;silhouetteMatch=null;livePoints={};}));
    }),
    const SizedBox(height:8),
    Row(children:[Expanded(child:FilledButton.tonal(onPressed:maskBusy||source==null?null:()=>buildMask(),
      child:Text(maskBusy?'Building guide…':'Build AI guide'))),const SizedBox(width:8),
      OutlinedButton(onPressed:maskBusy||source==null?null:edit,child:const Text('Edit / crop'))]),
    Wrap(alignment:WrapAlignment.spaceEvenly,crossAxisAlignment:WrapCrossAlignment.center,spacing:8,runSpacing:4,children:[
      IconButton(tooltip:'Change camera',onPressed:shooting||opening||cameras.length<2?null:(){cameraIndex=(cameraIndex+1)%cameras.length;openCamera();},icon:const Icon(Icons.cameraswitch)),
      DropdownButton<int>(value:timer,items:[0,3,10].map((n)=>DropdownMenuItem(value:n,child:Text(n==0?'No timer':'${n}s timer'))).toList(),onChanged:shooting?null:(v)=>setState(()=>timer=v!)),
      FilledButton(onPressed:shooting||opening||controller==null?null:capture,
        style:FilledButton.styleFrom(shape:const CircleBorder(),padding:const EdgeInsets.all(19)),
        child:Icon(shooting?Icons.hourglass_bottom:Icons.camera,size:32)),
      IconButton(tooltip:'Flash ${flash.name}',onPressed:controller==null?null:()async{
        final next=flash==FlashMode.off?FlashMode.auto:flash==FlashMode.auto?FlashMode.always:FlashMode.off;
        try{await controller!.setFlashMode(next);if(mounted)setState(()=>flash=next);}catch(e){report(e);}
      },icon:Icon(flash==FlashMode.off?Icons.flash_off:flash==FlashMode.auto?Icons.flash_auto:Icons.flash_on))]),
    ExpansionTile(title:const Text('Guide and camera controls'),children:[
      DropdownButton<String>(value:mode,isExpanded:true,itemHeight:null,items:const [DropdownMenuItem(value:'outline',child:Text('Focus outline')),
        DropdownMenuItem(value:'cutout',child:Text('Focus cutout')),DropdownMenuItem(value:'ghost',child:Text('Whole reference')),
        DropdownMenuItem(value:'off',child:Text('Guide off'))],onChanged:(v)=>setState(()=>mode=v!)),
      range('Trace',opacity,0,1,(v)=>setState(()=>opacity=v)),
      range('Outside dim',dim,0,.8,(v)=>setState(()=>dim=v)),
      range('Outside blur',blur,0,12,(v)=>setState(()=>blur=v)),
      range('Guide size',scale,.25,3,setGuideScale),
      range('Rotation',angle,-pi,pi,setGuideAngle),
      if(maxZoom>minZoom)range('Lens zoom',zoom,minZoom,maxZoom,(v)async{setState(()=>zoom=v);try{await controller?.setZoomLevel(v);}catch(e){report(e);}}),
      if(maxExposure>minExposure)range('Exposure',exposure,minExposure,maxExposure,(v)async{setState(()=>exposure=v);try{await controller?.setExposureOffset(v);}catch(e){report(e);}}),
      SwitchListTile.adaptive(contentPadding:EdgeInsets.zero,title:const Text('Adaptive guide'),
        subtitle:const Text('Small safe adjustments using observed joints. BODY score stays canonical.'),
        value:adaptiveGuide,onChanged:(value)=>setState(()=>adaptiveGuide=value)),
      SwitchListTile.adaptive(contentPadding:EdgeInsets.zero,title:const Text('Auto-align guide'),
        subtitle:const Text('Uses the live silhouette when body joints are uncertain.'),
        value:autoAlign,onChanged:(v)=>setState((){autoAlign=v;if(v)manualAlignment=false;})),
      Wrap(alignment:WrapAlignment.center,crossAxisAlignment:WrapCrossAlignment.center,spacing:8,runSpacing:4,children:[
        TextButton.icon(onPressed:toggleGuideMirror,icon:const Icon(Icons.flip),label:const Text('Mirror guide')),
        TextButton(onPressed:resetGuideAlignment,child:const Text('Reset alignment'))]),
      const Padding(padding:EdgeInsets.all(8),child:Text('Drag, pinch and rotate the reference. Tap the live image to focus. Android volume keys act as a shutter only on this screen. Guides never enter the original photo.',textAlign:TextAlign.center))
    ])
  ]));
  Map<String,PosePoint> nowFreshLivePoints(){
    final age=DateTime.now().millisecondsSinceEpoch-lastPoseEvidenceMs;
    return age>=0&&age<=1200?livePoints:{};
  }
  Widget preview()=>LayoutBuilder(builder:(context,c){
    final cam=controller,s=source;
    if(cam==null||!cam.value.isInitialized)return Center(child:Column(mainAxisSize:MainAxisSize.min,children:[
      if(opening)const CircularProgressIndicator(),Text(opening?'Opening camera…':'Camera paused / unavailable'),
      TextButton(onPressed:opening?null:openCamera,child:const Text('Retry camera'))]));
    final portrait=MediaQuery.orientationOf(context)==Orientation.portrait;
    final ratio=portrait?1/cam.value.aspectRatio:cam.value.aspectRatio;
    final w=min(c.maxWidth,c.maxHeight*ratio),h=w/ratio;
    guideViewport=Size(w,h);
    final qualifiedFit=tracking.state==TrackingState.body&&
      tracking.bodyAvailable(DateTime.now().millisecondsSinceEpoch)?fit:null;
    ArticulatedMesh? mesh;
    if(adaptiveGuide&&coachMode!='off'&&qualifiedFit!=null&&s!=null){
      final target=transformReference(widget.pose.prep.landmarks,
        x:x,y:y,scale:scale,angle:angle,mirror:mirror,
        previewMirror:controller?.description.lensDirection==CameraLensDirection.front,
        sourceWidth:s.width.toDouble(),sourceHeight:s.height.toDouble(),viewportWidth:w,viewportHeight:h);
      // Recompute only the display proposal for the current guide transform.
      // Capture fit/HUD scores remain canonical and are never fitted to the mesh.
      final proposal=comparePoses(target,livePoints).warp;
      final anchors=<String,Point<double>>{},adapted=<String,Point<double>>{},observed=<String,Point<double>>{};
      for(final entry in proposal.entries){
        final t=target[entry.key],l=livePoints[entry.key];
        if(t==null||l==null||t.confidence<.48||l.confidence<.48)continue;
        anchors[entry.key]=Point(t.x,t.y);
        adapted[entry.key]=Point(t.x+entry.value.dx,t.y+entry.value.dy);
        observed[entry.key]=Point(l.x,l.y);
      }
      mesh=buildArticulatedMesh(anchors,adapted,observedLive:observed,viewportAspect:w/h);
    }
    return Center(child:SizedBox(width:w,height:h,child:ClipRect(child:Stack(fit:StackFit.expand,children:[
      CameraPreview(cam),
      if(s!=null)GuideLayer(source:s,mask:mask,mode:mode,opacity:opacity,dim:dim,blur:blur,
        x:x,y:y,scale:scale,angle:angle,mirror:mirror,
        mesh:mesh,signalColor:coachMode=='off'?null:(qualifiedFit==null?Colors.grey:HSVColor.fromAHSV(1,qualifiedFit.score*1.2,.78,.95).toColor())),
      if(coachMode=='coach'&&qualifiedFit!=null&&livePoints.isNotEmpty)CustomPaint(painter:LiveSkeletonPainter(livePoints,qualifiedFit)),
      if(coachMode!='off')Positioned(bottom:16,left:12,right:12,child:FitHud(
        result:fit,silhouette:silhouetteMatch,mesh:mesh,mode:coachMode,preparing:widget.pose.prep.landmarks.isEmpty,
        tracking:tracking,
        referencePoints:transformReference(widget.pose.prep.landmarks,
          x:0,y:0,scale:1,angle:0,mirror:mirror,
          previewMirror:cam.description.lensDirection==CameraLensDirection.front),
        livePoints:nowFreshLivePoints(),referenceAspect:s==null?1:s.width/s.height,liveAspect:w/h)),
      GestureDetector(behavior:HitTestBehavior.opaque,
        onTapUp:(d)async{try{final point=Offset((d.localPosition.dx/w).clamp(0.0,1.0),(d.localPosition.dy/h).clamp(0.0,1.0));
          await cam.setFocusPoint(point);await cam.setExposurePoint(point);HapticFeedback.selectionClick();}catch(e){report(e);}},
        onScaleStart:(d){manualAlignment=true;focal=d.localFocalPoint;baseScale=scale;baseAngle=angle;},
        onScaleUpdate:(d){setState((){x+=(d.localFocalPoint.dx-focal.dx)/w;y+=(d.localFocalPoint.dy-focal.dy)/h;
          focal=d.localFocalPoint;scale=(baseScale*d.scale).clamp(.25,3.0);angle=(baseAngle+d.rotation).clamp(-pi,pi);
          invalidateGuideEvidence();});}),
      if(mask==null&&!guideBypass&&mode!='off')Positioned.fill(child:GuidePrepOverlay(
        stage:widget.pose.prep.stage,waitingSeconds:guideWaitSeconds,busy:maskBusy,
        terminalState:widget.pose.prep.job?.terminalState,
        onBuild:maskBusy?null:()=>buildMask(),
        onBypass:()=>setState((){guideBypass=true;mode='off';message='Guide bypassed. Clean capture remains available.';}),
        onBack:()=>Navigator.maybePop(context))),
      if(countdown>0)Center(child:Text('$countdown',style:const TextStyle(fontSize:100,fontWeight:FontWeight.bold,shadows:[Shadow(blurRadius:12)])))
    ]))));
  });
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Match the pose')),
    body:SafeArea(child:LayoutBuilder(builder:(context,c){
      if(c.maxWidth>c.maxHeight)return Row(children:[Expanded(child:preview()),SizedBox(width:min(370,c.maxWidth*.44),child:controls())]);
      return Column(children:[Expanded(child:preview()),SizedBox(height:min(330,c.maxHeight*.43),child:controls())]);
    })));
}

class GuidePrepOverlay extends StatelessWidget{
  const GuidePrepOverlay({super.key,required this.stage,required this.waitingSeconds,required this.busy,
    required this.onBuild,required this.onBypass,required this.onBack,this.terminalState});
  final String stage;final int waitingSeconds;final bool busy;
  final String? terminalState;
  final VoidCallback? onBuild;final VoidCallback onBypass,onBack;
  @override Widget build(BuildContext context){
    final takingLong=waitingSeconds>=10;
    final stopped=terminalState!=null&&!busy;
    return ColoredBox(color:Colors.black.withValues(alpha:.74),child:Center(child:ConstrainedBox(
      constraints:const BoxConstraints(maxWidth:360),child:Card(
        color:const Color(0xee1c1920),child:Padding(padding:const EdgeInsets.all(18),child:Column(
          mainAxisSize:MainAxisSize.min,children:[
            SizedBox(width:84,height:84,child:CustomPaint(painter:_PrepSkeletonPainter())),
            const SizedBox(height:14),
            Text('Preparing pose guide',style:Theme.of(context).textTheme.titleMedium),
            const SizedBox(height:6),
            Text(stage.isEmpty?'Starting local person analysis…':stage,textAlign:TextAlign.center),
            const SizedBox(height:12),
            if(!stopped)const LinearProgressIndicator(),
            const SizedBox(height:8),
            Text(stopped?'Processing stopped. Retry or continue without guide.':
              'Waiting here: ${waitingSeconds}s · ${takingLong?'taking longer than usual':'No calibrated time estimate'}',
              style:Theme.of(context).textTheme.bodySmall,textAlign:TextAlign.center),
            const SizedBox(height:14),
            if(onBuild!=null)FilledButton.tonal(onPressed:onBuild,child:Text(busy?'Building guide…':stopped?'Retry guide':'Prioritize guide now')),
            Wrap(alignment:WrapAlignment.center,spacing:8,children:[
              TextButton(onPressed:onBypass,child:const Text('Continue without guide')),
              TextButton(onPressed:onBack,child:const Text('Back'))
            ]),
            Text('Camera can initialize underneath this screen. No unfinished reference is shown as a cutout.',
              textAlign:TextAlign.center,style:Theme.of(context).textTheme.bodySmall)
          ]))))));
  }
}
class _PrepSkeletonPainter extends CustomPainter{
  @override void paint(Canvas c,Size s){
    final p=Paint()..color=const Color(0xffd9b7f2)..strokeWidth=4..strokeCap=StrokeCap.round..style=PaintingStyle.stroke;
    Offset q(double x,double y)=>Offset(s.width*x,s.height*y);
    c.drawCircle(q(.5,.16),s.width*.09,p);
    for(final e in const [[.5,.25,.5,.55],[.5,.33,.24,.48],[.5,.33,.76,.48],[.5,.55,.32,.82],[.5,.55,.68,.82]]){
      c.drawLine(q(e[0],e[1]),q(e[2],e[3]),p);
    }
    c.drawCircle(q(.5,.55),3,p..style=PaintingStyle.fill);
  }
  @override bool shouldRepaint(covariant CustomPainter oldDelegate)=>false;
}

class FitHud extends StatelessWidget{
  const FitHud({super.key,required this.result,required this.silhouette,required this.mode,required this.preparing,required this.tracking,this.mesh,
    this.referencePoints=const {},this.livePoints=const {},this.referenceAspect=1,this.liveAspect=1});
  final FitResult? result;final SilhouetteMatch? silhouette;final String mode;final bool preparing;
  final EvidenceTracker tracking;final ArticulatedMesh? mesh;
  final Map<String,PosePoint> referencePoints,livePoints;
  final double referenceAspect,liveAspect;
  @override Widget build(BuildContext context){
    final r=result,s=silhouette;
    final now=DateTime.now().millisecondsSinceEpoch;
    final poseReliable=tracking.state==TrackingState.body&&tracking.bodyAvailable(now)&&!preparing&&r!=null&&r.visible>=6&&r.perJoint.isNotEmpty;
    final shapeReliable=tracking.state!=TrackingState.search&&tracking.shapeAvailable(now)&&s?.reliable==true;
    final signal=poseReliable?r.score:(shapeReliable?s!.shapeScore:0);
    final color=!(poseReliable||shapeReliable)?Colors.grey:HSVColor.fromAHSV(1,signal*1.2,.80,.96).toColor();
    final hint=poseReliable?r.hint:shapeReliable?s!.hint:(preparing?'Reference joints unavailable · using silhouette when possible':'Find your body in frame');
    if(mode=='minimal'){
      return IgnorePointer(child:Align(alignment:Alignment.centerLeft,child:Container(
        width:24,height:24,decoration:BoxDecoration(shape:BoxShape.circle,color:Colors.black45,
          border:Border.all(color:color,width:4),boxShadow:[BoxShadow(blurRadius:8,color:color.withValues(alpha:.28))]))));
    }
    return IgnorePointer(child:Align(alignment:Alignment.center,child:Container(
      constraints:const BoxConstraints(maxWidth:330),
      padding:const EdgeInsets.symmetric(horizontal:10,vertical:7),
      decoration:BoxDecoration(color:Colors.black.withValues(alpha:.56),borderRadius:BorderRadius.circular(999),
        border:Border.all(color:color.withValues(alpha:.55),width:1)),
      child:Column(mainAxisSize:MainAxisSize.min,crossAxisAlignment:CrossAxisAlignment.stretch,children:[
        Row(mainAxisSize:MainAxisSize.min,children:[
        Container(width:9,height:9,decoration:BoxDecoration(shape:BoxShape.circle,color:color,
          boxShadow:[BoxShadow(blurRadius:8,color:color.withValues(alpha:.45))])),
        const SizedBox(width:7),
        Text(poseReliable?'BODY ${r.score}':shapeReliable?'SHAPE':'SEARCH',style:TextStyle(color:color,fontSize:13,fontWeight:FontWeight.w800)),
        const SizedBox(width:7),
        Flexible(child:Text(hint,maxLines:1,overflow:TextOverflow.ellipsis,
          style:const TextStyle(fontSize:11,fontWeight:FontWeight.w600))),
        if(mode=='coach'&&poseReliable)...[
          const SizedBox(width:7),
          Text('${r.visible}/${r.total}',style:Theme.of(context).textTheme.labelSmall)
        ] else if(mode=='coach'&&shapeReliable)...[
          const SizedBox(width:7),
          Text('approx ${s!.shapeScore}',style:Theme.of(context).textTheme.labelSmall)
        ]
        ]),
        if(mode=='coach')
          Padding(padding:const EdgeInsets.only(top:4),child:Text(
            jointDetail(referencePoints,livePoints,referenceAspect:referenceAspect,liveAspect:liveAspect),maxLines:4,softWrap:true,
            overflow:TextOverflow.ellipsis,style:Theme.of(context).textTheme.labelSmall)),
        // Bounded coach detail below the compact status row, not beside it.
        // These geometry distances are not BODY pose-match percentages.
        if(mode=='coach'&&poseReliable&&mesh!=null)
          Padding(padding:const EdgeInsets.only(top:4),child:Text(
            'Guide shift ${(mesh!.maximumShift*100).toStringAsFixed(1)}% · remaining ${(mesh!.residualError*100).toStringAsFixed(1)}% frame',
            maxLines:2,softWrap:true,overflow:TextOverflow.ellipsis,
            style:Theme.of(context).textTheme.labelSmall))
      ]))));
  }
}

class LiveSkeletonPainter extends CustomPainter{
  LiveSkeletonPainter(this.points,this.fit);
  final Map<String,PosePoint> points;final FitResult? fit;
  @override void paint(Canvas canvas,Size size){
    for(final bone in fitBones){
      final a=points[bone[0]],b=points[bone[1]];if(a==null||b==null||a.confidence<.35||b.confidence<.35)continue;
      final q=min(fit?.perJoint[bone[0]]??.4,fit?.perJoint[bone[1]]??.4);
      final color=HSVColor.fromAHSV(.95,q*120,.82,.98).toColor();
      canvas.drawLine(Offset(a.x*size.width,a.y*size.height),Offset(b.x*size.width,b.y*size.height),
        Paint()..color=color..strokeWidth=4..strokeCap=StrokeCap.round);
    }
    for(final e in points.entries){
      if(e.value.confidence<.45)continue;final q=fit?.perJoint[e.key]??.4;
      canvas.drawCircle(Offset(e.value.x*size.width,e.value.y*size.height),4,
        Paint()..color=HSVColor.fromAHSV(.95,q*120,.82,.98).toColor());
    }
  }
  @override bool shouldRepaint(covariant LiveSkeletonPainter old)=>true;
}

