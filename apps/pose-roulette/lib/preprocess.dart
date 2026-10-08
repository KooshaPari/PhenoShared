import 'dart:collection';
import 'dart:async';
import 'dart:io';
import 'dart:math';
import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:google_mlkit_pose_detection/google_mlkit_pose_detection.dart' as mlpose;
import 'package:google_mlkit_selfie_segmentation/google_mlkit_selfie_segmentation.dart' as mlseg;
import 'domain.dart';
import 'native.dart';
import 'pose_semantics.dart';
import 'preparation_lane.dart';
import 'preparation_job.dart';
import 'reference_pose_support.dart';

class PosePreprocessor {
  PosePreprocessor(this.deck)
      : _fastPose = mlpose.PoseDetector(options: mlpose.PoseDetectorOptions(
          mode: mlpose.PoseDetectionMode.single, model: mlpose.PoseDetectionModel.base)),
        _qualityPose = mlpose.PoseDetector(options: mlpose.PoseDetectorOptions(
          mode: mlpose.PoseDetectionMode.single, model: mlpose.PoseDetectionModel.accurate)),
        _fastMask = mlseg.SelfieSegmenter(mode: mlseg.SegmenterMode.single, enableRawSizeMask: true);

  final Deck deck;
  final mlpose.PoseDetector _fastPose, _qualityPose;
  final mlseg.SelfieSegmenter _fastMask;
  final Queue<Pose> _fastQueue = Queue<Pose>(), _qualityQueue = Queue<Pose>();
  final Set<String> _fastQueued = {}, _qualityQueued = {};
  final Map<String,int> _revisions = {};
  final Map<String,PreparationJob> _activeJobs = {};
  bool _owns(Pose pose,int revision) => !_disposed && deck.poses.contains(pose) &&
      _revisions[pose.id]==revision && pose.prep.quality!='manual';
  bool _fastRunning=false,_qualityRunning=false,_disposed=false;
  static const fastBudget=Duration(seconds:8), qualityBudget=Duration(seconds:20);
  static const fastJobBudget=Duration(seconds:45), qualityJobBudget=Duration(seconds:45);
  int get _now=>DateTime.now().millisecondsSinceEpoch;

  int get fastPending => _fastQueue.length + (_fastRunning ? 1 : 0);
  int get qualityPending => _qualityQueue.length + (_qualityRunning ? 1 : 0);

  void start() {
    for (final pose in deck.poses) {
      // A persisted active attempt cannot still be running after process restart.
      if(pose.prep.job?.active==true){
        pose.prep.job!.finish('failed',_now);
        pose.prep.error='Previous processing was interrupted. Retrying locally.';
      }
      if (!pose.prep.ready || pose.prep.landmarks.isEmpty || pose.maskPath == null) enqueue(pose);
      else if (pose.prep.quality != 'manual' &&
          (pose.prep.quality != 'native-quality' || needsReferencePoseRecovery(pose.prep))) _enqueueQuality(pose);
    }
  }

  void enqueue(Pose pose) {
    if (_disposed || !deck.poses.contains(pose) || pose.prep.quality=='manual' || _fastQueued.contains(pose.id)) return;
    _fastQueued.add(pose.id);
    _activeJobs[pose.id]?.finish('superseded',_now);
    _revisions[pose.id]=(_revisions[pose.id]??0)+1;
    pose.prep.stage='Queued';
    pose.prep.error=null;
    pose.prep.updatedAt=DateTime.now().millisecondsSinceEpoch;
    _fastQueue.add(pose);
    _persist(pose);
    _pumpFast();
  }

  Future<void> _pumpFast() async {
    if (_fastRunning || _disposed) return;
    _fastRunning=true;
    try {
      while (_fastQueue.isNotEmpty && !_disposed) {
        final pose=_fastQueue.removeFirst();
        try {
          if (!deck.poses.contains(pose)) continue;
          await _runJob(pose,()=>_fast(pose),fastJobBudget,'decode');
          if (!_disposed && deck.poses.contains(pose)) _enqueueQuality(pose);
        } finally { _fastQueued.remove(pose.id); }
      }
    } finally {
      _fastRunning=false;
      _pumpQuality();
    }
  }

  void _enqueueQuality(Pose pose) {
    if (_disposed || _qualityQueued.contains(pose.id) || pose.prep.quality=='manual') return;
    _qualityQueued.add(pose.id);
    _qualityQueue.add(pose);
    _pumpQuality();
  }

  Future<void> _pumpQuality() async {
    if (_qualityRunning || _disposed) return;
    // Fast-first: every new reference gets a usable guide before expensive refinement starts.
    if (_fastRunning || _fastQueue.isNotEmpty) return;
    _qualityRunning=true;
    try {
      while (_qualityQueue.isNotEmpty && !_disposed) {
        if (_fastRunning || _fastQueue.isNotEmpty) break;
        final pose=_qualityQueue.removeFirst();
        try {
          if (!deck.poses.contains(pose) || pose.prep.quality=='manual') continue;
          await _runJob(pose,()=>_quality(pose),qualityJobBudget,'quality-refinement');
        } finally { _qualityQueued.remove(pose.id); }
      }
    } finally {
      _qualityRunning=false;
      if (_fastQueue.isEmpty && _qualityQueue.isNotEmpty && !_disposed) {
        Future<void>.delayed(const Duration(milliseconds:80),_pumpQuality);
      }
    }
  }

  Future<void> _runJob(Pose pose,Future<void> Function() work,Duration budget,String stage) async {
    final revision=_revisions.putIfAbsent(pose.id,()=>0);
    if(!_owns(pose,revision))return;
    final job=PreparationJob(jobId:uniqueId(),generation:revision,
      sourceRevision:pose.path,startedAt:_now,deadline:_now+budget.inMilliseconds,
      attempt:(pose.prep.job?.attempt??0)+1,stage:stage);
    _activeJobs[pose.id]=job;pose.prep.job=job;
    try {
      await work().timeout(budget);
      if(!_owns(pose,revision)||pose.prep.job!=job){job.finish('superseded',_now);return;}
      job.finish(pose.maskPath==null?'failed':pose.prep.error==null?'ready':'ready-with-warning',_now,
        revision:revision);
    } catch(e) {
      if(!_owns(pose,revision)||pose.prep.job!=job){job.finish('superseded',_now);return;}
      // Invalidate every late callback before making the timeout outcome visible.
      _revisions[pose.id]=revision+1;
      pose.prep.ready=pose.maskPath!=null;
      pose.prep.stage=pose.prep.ready?'Ready · refinement stopped':'Taking longer than usual · Retry or continue without guide';
      pose.prep.error='$e';pose.prep.updatedAt=_now;
      job.finish(pose.prep.ready?'ready-with-warning':'failed',_now,
        revision:pose.prep.ready?revision:null);
    } finally {
      if(_activeJobs[pose.id]==job)_activeJobs.remove(pose.id);
      if(!_disposed&&deck.poses.contains(pose)&&pose.prep.job==job){
        if(job.active)job.finish(pose.prep.quality=='manual'?'superseded':'cancelled',_now);
        await _persist(pose);
      }
    }
  }

  void _stage(Pose pose,String stage){
    final job=_activeJobs[pose.id];
    if(job?.active==true&&job==pose.prep.job)job!.enter(stage,_now);
  }
  Future<T> _measuredLane<T>(Pose pose,String name,Future<T> Function() run,{bool reused=false})async{
    final job=_activeJobs[pose.id];job?.startLane(name,_now);
    try{
      final value=await run();job?.finishLane(name,reused?'reused':'completed',_now);return value;
    }catch(error){
      job?.finishLane(name,error is TimeoutException?'timed-out':'failed',_now);rethrow;
    }
  }

  Future<Map<String,PosePoint>> _nativeReferencePose(String path) async {
    final raw=await Native.poseImage(path);
    final points=<String,PosePoint>{};
    for(final entry in raw.entries){
      if(entry.value is! Map)continue;
      final j=Map<String,dynamic>.from(entry.value as Map);
      final x=j['x'],y=j['y'],z=j['z'],confidence=j['confidence'];
      if(x is num&&y is num&&confidence is num&&x.isFinite&&y.isFinite&&confidence.isFinite&&(z is! num||z.isFinite)){
        points[entry.key]=PosePoint(x.toDouble(),y.toDouble(),z is num?z.toDouble():0,confidence.toDouble().clamp(0,1));
      }
    }
    return points;
  }

  Future<Map<String,PosePoint>> _landmarks(mlpose.PoseDetector detector, String path, int width, int height) async {
    final poses=await detector.processImage(mlpose.InputImage.fromFilePath(path));
    if (poses.isEmpty) return {};
    final candidates=<Map<String,PosePoint>>[];
    for(final pose in poses){
      final points=<String,PosePoint>{};
      for(final landmark in pose.landmarks.values){
        if(!landmark.x.isFinite||!landmark.y.isFinite||!landmark.z.isFinite||!landmark.likelihood.isFinite)continue;
        points[landmark.type.name]=PosePoint(
          (landmark.x/width).clamp(-.5,1.5),
          (landmark.y/height).clamp(-.5,1.5),
          landmark.z/max(width,height),
          landmark.likelihood.clamp(0,1));
      }
      candidates.add(points);
    }
    return bestReferencePose(candidates);
  }


  int _poseSupport(Map<String,PosePoint> points) => referencePoseSupport(points);

  Map<String,PosePoint> _unrotate(Map<String,PosePoint> points,int quarter) {
    final q=((quarter%4)+4)%4;
    if(q==0)return points;
    return points.map((key,p) {
      double x=p.x,y=p.y;
      if(q==1){final nx=y;final ny=1-x;x=nx;y=ny;}
      else if(q==2){x=1-x;y=1-y;}
      else if(q==3){final nx=1-y;final ny=x;x=nx;y=ny;}
      return MapEntry(key,PosePoint(x,y,p.z,p.confidence));
    });
  }

  Future<String> _rotatedTemp(String path,int quarter) async {
    final src=await pictureFile(path,maxSide:2200);
    final swap=quarter.isOdd,w=swap?src.height:src.width,h=swap?src.width:src.height;
    final recorder=ui.PictureRecorder(),canvas=ui.Canvas(recorder);
    canvas.translate(w/2,h/2);canvas.rotate(quarter*pi/2);
    canvas.drawImage(src,ui.Offset(-src.width/2,-src.height/2),ui.Paint());
    final picture=recorder.endRecording(),image=await picture.toImage(w,h);
    picture.dispose();src.dispose();
    final file=File('${deck.root}/pose-rotate-${uniqueId()}.png');
    try{await file.writeAsBytes(await pngBytes(image),flush:true);}finally{image.dispose();}
    return file.path;
  }

  Future<Map<String,PosePoint>> _rotationRescue(
      String path, Future<Map<String,PosePoint>> Function(String,int,int) detect) async {
    final original=await pictureFile(path,maxSide:2200);
    final ow=original.width,oh=original.height;original.dispose();
    var best=await detect(path,ow,oh),bestSupport=_poseSupport(best);
    if(bestSupport>=10)return best;
    for(final quarter in const [1,3,2]){
      String? temp;
      try{
        temp=await _rotatedTemp(path,quarter);
        final swap=quarter.isOdd;
        final candidate=await detect(temp,swap?oh:ow,swap?ow:oh);
        final support=_poseSupport(candidate);
        if(support>bestSupport){best=_unrotate(candidate,quarter);bestSupport=support;}
        if(bestSupport>=10)break;
      }finally{
        if(temp!=null){try{final f=File(temp);if(await f.exists())await f.delete();}catch(_){}}
      }
    }
    return best;
  }

  Future<Uint8List> _maskPng(mlseg.SegmentationMask mask) async {
    final w=mask.width,h=mask.height;
    if(w<=0||h<=0||w*h>16000000||mask.confidences.length!=w*h||
        mask.confidences.any((c)=>!c.isFinite||c<0||c>1)){
      throw const FormatException('Invalid segmentation mask dimensions or confidence.');
    }
    final raw=Uint8List(w*h*4);
    for(var i=0;i<w*h;i++){
      final a=(mask.confidences[i].clamp(0.0,1.0)*255).round();
      final o=i*4; raw[o]=255;raw[o+1]=255;raw[o+2]=255;raw[o+3]=a;
    }
    final buffer=await ui.ImmutableBuffer.fromUint8List(raw);
    final descriptor=ui.ImageDescriptor.raw(buffer,width:w,height:h,pixelFormat:ui.PixelFormat.rgba8888,rowBytes:w*4);
    final codec=await descriptor.instantiateCodec();
    try {
      final image=(await codec.getNextFrame()).image;
      try { return await pngBytes(image); } finally { image.dispose(); }
    } finally {
      codec.dispose();descriptor.dispose();buffer.dispose();
    }
  }

  // Persistence is bounded independently of perception. Disk errors are visible
  // warnings and cannot stop the rest of the preparation queue.
  Future<void> _persist(Pose pose) async {
    _stage(pose,'cache-write');
    try { await deck.save().timeout(fastBudget); }
    catch(e) {
      pose.prep.error=[pose.prep.error,'Cache write: $e'].whereType<String>().join(' · ');
    }
  }

  Future<void> _checkImage(String path) async {
    // The continuation disposes even if the caller's timeout has already fired.
    await pictureFile(path,maxSide:2200).then((image)=>image.dispose()).timeout(fastBudget);
  }

  Future<bool> _publishMask(Pose pose,int revision,Uint8List bytes,String quality) async {
    final file=File('${deck.root}/${pose.id}-mask-auto-${uniqueId()}.png');
    final write=file.writeAsBytes(bytes,flush:true);
    try { await write.timeout(fastBudget); }
    catch(e) {
      // A timeout cannot cancel filesystem IO. Delete this unique output if the
      // abandoned write eventually finishes; it never becomes a guide pointer.
      write.then((_) async { try { await file.delete(); } catch(_) {} },
          onError:(Object _) {});
      rethrow;
    }
    if(!_owns(pose,revision)){
      try { await file.delete(); } catch(_) {}
      return false;
    }
    // A unique file avoids overwriting the manual editor's stable mask while
    // awaiting IO. Ownership check and pointer publication have no async gap.
    pose.maskPath=file.path;
    pose.prep.quality=quality;
    pose.prep.ready=pose.maskPath!=null;
    pose.prep.stage='Ready · refining';
    pose.prep.updatedAt=DateTime.now().millisecondsSinceEpoch;
    await _persist(pose);
    return true;
  }

  Future<void> _fast(Pose pose) async {
    final revision=_revisions[pose.id]??0;
    if(!_owns(pose,revision))return;
    pose.prep.stage='Fast guide';
    pose.prep.updatedAt=DateTime.now().millisecondsSinceEpoch;
    String? problem;
    try {
      await _persist(pose);
      _stage(pose,'decode');
      await _checkImage(pose.path);
      if(!_owns(pose,revision))return;
      final needPose=pose.prep.landmarks.isEmpty;
      final needMask=pose.maskPath==null;
      // Both observers attach immediately. Each publishes independently, before
      // the aggregate awaits, so mask-first readiness never requires joints.
      _stage(pose,'parallel-segmentation-and-pose');
      final poseFuture=observePreparationLane(_measuredLane(pose,'pose-extraction',()=>needPose
        ?_rotationRescue(pose.path,(path,width,height)=>Platform.isIOS
            ?_nativeReferencePose(path)
            :_landmarks(_fastPose,path,width,height)).timeout(fastBudget)
        :Future.value(pose.prep.landmarks),reused:!needPose),publish:(points) async {
          if(!_owns(pose,revision))return;
          pose.prep.landmarks=points;
          if(points.isNotEmpty)pose.prep.semantics=describePose(points).json();
          pose.prep.updatedAt=DateTime.now().millisecondsSinceEpoch;
          await _persist(pose);
        });
      final maskFuture=observePreparationLane(_measuredLane(pose,'fast-segmentation',()=>needMask
        ?_fastMask.processImage(mlseg.InputImage.fromFilePath(pose.path)).timeout(fastBudget)
        :Future<mlseg.SegmentationMask?>.value(null),reused:!needMask),publish:(fastMask) async {
          if(!needMask||fastMask==null||!_owns(pose,revision))return;
          _stage(pose,'mask-validation');
          final bytes=await _maskPng(fastMask).timeout(fastBudget);
          if(!_owns(pose,revision))return;
          await _publishMask(pose,revision,bytes,'fast');
        });
      final poseResult=await poseFuture,maskResult=await maskFuture;
      if(poseResult.error!=null)problem='Pose: ${poseResult.error}';
      if(maskResult.error!=null)problem=[problem,'Cutout: ${maskResult.error}'].whereType<String>().join(' · ');
      else if(needMask&&maskResult.value==null)problem=[problem,'Fast cutout unavailable'].whereType<String>().join(' · ');
      if(!_owns(pose,revision))return;
      pose.prep.ready=pose.maskPath!=null;
      pose.prep.stage=pose.prep.ready?'Ready · refining':'Guide unavailable · capture still works';
      pose.prep.error=[pose.prep.error,problem].whereType<String>().join(' · ');
      if(pose.prep.error!.isEmpty)pose.prep.error=null;
      pose.prep.updatedAt=DateTime.now().millisecondsSinceEpoch;
      await _persist(pose);
    } catch(e) {
      if(!_owns(pose,revision))return;
      pose.prep.ready=pose.maskPath!=null;
      pose.prep.quality=pose.prep.ready?pose.prep.quality:'none';
      pose.prep.stage=pose.prep.ready?'Ready · refinement unavailable':'Guide unavailable · capture still works';
      pose.prep.error='$e';
      pose.prep.updatedAt=DateTime.now().millisecondsSinceEpoch;
      await _persist(pose);
    }
  }

  Future<void> _quality(Pose pose) async {
    if (_disposed || !deck.poses.contains(pose)) return;
    final revision=_revisions.putIfAbsent(pose.id,()=>0);
    try { await _qualityAttempt(pose,revision); }
    catch(e) {
      if(!_owns(pose,revision))return;
      pose.prep.ready=pose.maskPath!=null;
      pose.prep.stage=pose.prep.ready?'Ready · refinement unavailable':'Guide unavailable · capture still works';
      pose.prep.error='Quality refinement: $e';
      pose.prep.updatedAt=DateTime.now().millisecondsSinceEpoch;
      // Persistence failure must not strand the remaining preparation queue.
      try { await _persist(pose); } catch(_) {}
    }
  }

  Future<void> _qualityAttempt(Pose pose,int revision) async {
    pose.prep.stage='Ready · background quality pass';
    pose.prep.updatedAt=DateTime.now().millisecondsSinceEpoch;
    await _persist(pose);
    String? warning=pose.prep.error;
    _stage(pose,'decode');
    await _checkImage(pose.path);
    if(!_owns(pose,revision))return;
    final output='${deck.root}/${pose.id}-mask-quality-${uniqueId()}.png';
    // Accurate landmarks and quality segmentation are independent upgrades;
    // run them concurrently so one cannot serially double preparation time.
    _stage(pose,'quality-refinement');
    final reusePose=reusableReferencePose(pose.prep.landmarks);
    final accurateFuture=observePreparationLane(_measuredLane(pose,'quality-pose',()=>reusePose
      ?Future.value(pose.prep.landmarks)
      :_rotationRescue(pose.path,(path,width,height)=>Platform.isIOS
          ?_nativeReferencePose(path)
          :_landmarks(_qualityPose,path,width,height)).timeout(qualityBudget),reused:reusePose));
    final matteFuture=observePreparationLane(_measuredLane(pose,'quality-matte',()=>Native.matte(pose.path,output,quality:'quality').timeout(qualityBudget)));
    try {
      final result=await accurateFuture;
      if(result.error!=null)throw result.error!;
      final accurate=result.value!;
      if(!_owns(pose,revision))return;
      if(isReferencePoseUpgrade(pose.prep.landmarks,accurate)){
        pose.prep.landmarks=accurate;pose.prep.semantics=describePose(accurate).json();
      }
    } catch(e) {
      warning=[warning,'Accurate pose: $e'].whereType<String>().join(' · ');
    }
    try {
      final result=await matteFuture;
      if(result.error!=null)throw result.error!;
      final generated=result.value!;
      if(!_owns(pose,revision))return;
      if(await File(generated).exists()){
        if(!_owns(pose,revision))return;
        // Native output is already unique; publish the pointer, never copy over
        // a path shared with manual corrections.
        pose.maskPath=generated;
        pose.prep.quality='native-quality';
      }
    } catch(e) {
      warning=[warning,'Quality cutout: $e'].whereType<String>().join(' · ');
    }
    if(!_owns(pose,revision))return;
    pose.prep.ready=pose.maskPath!=null;
    pose.prep.stage=pose.prep.ready?'Ready':'Guide unavailable · capture still works';
    pose.prep.error=warning;
    pose.prep.updatedAt=DateTime.now().millisecondsSinceEpoch;
    await _persist(pose);
  }

  Future<void> dispose() async {
    _disposed=true;_fastQueue.clear();_qualityQueue.clear();
    for(final job in _activeJobs.values){job.finish('cancelled',_now);}
    _activeJobs.clear();
    await _fastPose.close();await _qualityPose.close();await _fastMask.close();
  }
}

