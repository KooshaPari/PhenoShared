import 'dart:async';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';
import 'domain.dart';
import 'native.dart';
import 'template_pack.dart';

class ReviewPage extends StatefulWidget{
  const ReviewPage({super.key,required this.shot,required this.root,this.wheelExists});
  final Shot shot;final String root;
  final Future<bool> Function(String path)? wheelExists;
  @override State<ReviewPage> createState()=>_ReviewPageState();
}
class _ReviewPageState extends State<ReviewPage> with WidgetsBindingObserver{
  bool busy=false,encoding=false;double progress=0;String? video;String details='Original kept in this app.';
  String recapStyle='snap';
  TemplatePack? template;bool packCancelled=false;int exportGeneration=0;
  bool ownsExport(int token)=>mounted&&exportGeneration==token&&!packCancelled;
  void cancelExport(){
    if(!encoding||packCancelled)return;
    packCancelled=true;exportGeneration++;
    unawaited(Native.cancelRecap().catchError((Object error){
      debugPrint('Recap cancellation could not be confirmed: $error');
    }));
    if(mounted)setState(()=>progress=0);
  }
  Future<void> removePartial(File file)async{try{if(await file.exists())await file.delete();}catch(_){} }
  StreamSubscription<MethodCall>? subscription;
  @override void initState(){super.initState();WidgetsBinding.instance.addObserver(this);
    subscription=Native.events.stream.listen((event){
      if(event.method=='recapProgress'&&mounted&&encoding)setState(()=>progress=(event.arguments as num).toDouble());
    });inspect();}
  Future<void> inspect()async{
    try{
      final size=await File(widget.shot.path).length();
      if(mounted)setState(()=>details='Original · ${(size/1048576).toStringAsFixed(1)} MB · kept in this app');
    }on FileSystemException{
      if(mounted)setState(()=>details='Original file is unavailable. Restore it before saving or exporting.');
    }
  }
  void notice(Object text){if(mounted)ScaffoldMessenger.of(context).showSnackBar(SnackBar(content:Text('$text')));}
  @override void dispose(){subscription?.cancel();WidgetsBinding.instance.removeObserver(this);
    exportGeneration++;packCancelled=true;if(encoding)unawaited(Native.cancelRecap().catchError((Object error){
      debugPrint('Recap cancellation could not be confirmed: $error');
    }));super.dispose();}
  @override void didChangeAppLifecycleState(AppLifecycleState state){
    if(state==AppLifecycleState.paused&&encoding){cancelExport();notice('Video export cancelled when the app went into the background. The original is safe.');}
  }
  Future<void> save(String path,{bool isVideo=false})async{
    setState(()=>busy=true);
    try{await Native.saveMedia(path,video:isVideo);notice(isVideo?'Video saved separately to your photo library.':'Original photo saved to your photo library.');}
    catch(e){notice(e);}finally{if(mounted)setState(()=>busy=false);}
  }
  Future<void> share(String path)async{
    try{await SharePlus.instance.share(ShareParams(files:[XFile(path)],title:'Pose Roulette'));}catch(e){notice(e);}
  }
  Future<void> createRecap()async{
    final draw=widget.shot.draw;if(draw==null||encoding)return;
    final token=++exportGeneration;
    final output=File('${widget.root}/recap-${uniqueId()}.mp4');
    setState((){encoding=true;progress=0;packCancelled=false;});
    try{
      final exists=await (widget.wheelExists?.call(draw.wheelPath)??File(draw.wheelPath).exists());
      if(!ownsExport(token))return;
      if(!exists)throw StateError('The original wheel snapshot is unavailable; a different spin will not be substituted.');
      final path=await Native.recap({'wheel':draw.wheelPath,'reference':widget.shot.referencePath,
        'photo':widget.shot.path,'start':draw.start,'travel':draw.travel,'target':draw.target,
        'style':recapStyle,'output':output.path});
      if(!ownsExport(token)){await removePartial(output);return;}
      if(path!=output.path)throw StateError('The encoder returned an unexpected output path.');
      if(!await output.exists()||await output.length()==0)throw StateError('The encoder did not produce a complete video.');
      if(!ownsExport(token)){await removePartial(output);return;}
      setState(()=>video=path);
    }catch(e){await removePartial(output);if(ownsExport(token))notice(e);}
    finally{if(mounted)setState(()=>encoding=false);}
  }
  Future<void> makeTemplatePack()async{
    if(encoding)return;
    final token=++exportGeneration;
    final directory=Directory('${widget.root}/template-${uniqueId()}');
    setState((){encoding=true;progress=0;packCancelled=false;});
    try{
      final result=await createTemplatePack(widget.shot,directory,render:Native.recap,
        style:recapStyle,cancelled:()=>!ownsExport(token));
      if(!ownsExport(token)){
        try{await directory.delete(recursive:true);}catch(_){}
        await removePartial(File('${directory.path}.zip'));return;
      }
      setState(()=>template=result);
      if(result.warnings.isNotEmpty)notice('Source photos are ready. ${result.warnings.join(' ')}');
    }catch(e){if(ownsExport(token))notice(e);}finally{if(mounted)setState(()=>encoding=false);}
  }
  Future<void> shareTemplateAssets()async{
    final current=template;if(current==null||encoding)return;
    try{await SharePlus.instance.share(ShareParams(files:current.assets.map((f)=>XFile(f.path)).toList(),title:'Pose Roulette ordered template assets'));}
    catch(e){notice(e);}
  }
  Widget templateAssetControls(File file){
    final name=file.uri.pathSegments.last;
    final extension=name.split('.').last.toLowerCase();
    final isVideo=extension=='mp4';
    final isPhoto=(name.startsWith('reference-original.')||name.startsWith('photo-original.'))&&
      const {'jpg','jpeg','png','heic','heif','webp'}.contains(extension);
    return Padding(padding:const EdgeInsets.only(top:8),child:Column(
      crossAxisAlignment:CrossAxisAlignment.stretch,children:[
        Text(name,style:Theme.of(context).textTheme.bodySmall),
        Wrap(spacing:8,children:[
          OutlinedButton(onPressed:encoding?null:()=>share(file.path),child:const Text('Share this file')),
          if(isPhoto||isVideo)OutlinedButton(onPressed:busy||encoding?null:()=>save(file.path,isVideo:isVideo),
            child:Text(isVideo?'Save video':'Save photo')),
        ])
      ]));
  }
  @override Widget build(BuildContext context)=>PopScope(canPop:!encoding,child:Scaffold(
    appBar:AppBar(title:const Text('Your photo')),
    body:SafeArea(child:Column(children:[
      Expanded(child:InteractiveViewer(child:Image.file(File(widget.shot.path),fit:BoxFit.contain,cacheWidth:1600,
        errorBuilder:(context,error,stackTrace)=>const Center(child:Text('Original file is unavailable.'))))),
      ConstrainedBox(constraints:BoxConstraints(maxHeight:MediaQuery.sizeOf(context).height*.47),child:SingleChildScrollView(
        padding:const EdgeInsets.all(16),child:Column(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
          Text(widget.shot.poseName,style:Theme.of(context).textTheme.titleMedium),Text(details),
          const SizedBox(height:10),Row(children:[
            Expanded(child:FilledButton.icon(onPressed:busy?null:()=>save(widget.shot.path),icon:const Icon(Icons.save_alt),label:const Text('Save original'))),
            const SizedBox(width:8),IconButton(tooltip:'Share original',onPressed:()=>share(widget.shot.path),icon:const Icon(Icons.ios_share))]),
          ExpansionTile(tilePadding:EdgeInsets.zero,title:const Text('Optional: spin → pose → photo video'),children:[
            const Text('A separate 6.4-second, 720 × 1280 H.264 MP4. It replays the actual draw with kinetic edits, punches into the selected pose, whip-cuts to the final photo, and holds a styled end frame. No microphone. Your original is untouched.'),
            const SizedBox(height:10),
            SegmentedButton<String>(segments:const [
              ButtonSegment(value:'snap',label:Text('Snap')),
              ButtonSegment(value:'editorial',label:Text('Editorial')),
              ButtonSegment(value:'chaos',label:Text('Chaos'))],
              selected:{recapStyle},onSelectionChanged:encoding?null:(s)=>setState(()=>recapStyle=s.first)),
            const SizedBox(height:10),
            if(widget.shot.draw==null)const Text('This reference was not selected by a recorded spin. No replacement spin will be invented.'),
            if(encoding)...[LinearProgressIndicator(value:progress),Text('${(progress*100).round()}%'),
              TextButton(onPressed:packCancelled?null:cancelExport,child:Text(packCancelled?'Cancelling export…':'Cancel video export'))]
            else FilledButton.tonal(onPressed:widget.shot.draw==null?null:createRecap,child:Text(video==null?'Make recap video':'Make another recap')),
            if(video!=null)...[const SizedBox(height:8),const Text('MP4 ready. Save or share it as a second file.'),
              Wrap(spacing:8,children:[OutlinedButton(onPressed:busy?null:()=>save(video!,isVideo:true),child:const Text('Save video')),
                OutlinedButton.icon(onPressed:()=>share(video!),icon:const Icon(Icons.ios_share),label:const Text('Share video'))])]
          ]),
          ExpansionTile(tilePadding:EdgeInsets.zero,title:const Text('Editable template pack'),children:[
            const Text('A ZIP containing unchanged reference and final photos, the recorded wheel, ordered silent vertical clips, and an asset manifest. Import the numbered clips into your editor. If video export fails, source photos remain available.'),
            const SizedBox(height:10),
            if(encoding)...[LinearProgressIndicator(value:progress),
              Text('Exporting · ${(progress*100).round()}% of current clip'),
              TextButton(onPressed:packCancelled?null:cancelExport,child:Text(packCancelled?'Cancelling export…':'Cancel export'))],
            FilledButton.tonal(onPressed:encoding?null:makeTemplatePack,child:const Text('Build template pack')),
            if(template!=null)...[
              Text(encoding?'Previous pack: sharing paused during export.':template!.warnings.isEmpty?'Template pack ready.':'Source pack ready; some clips are unavailable.'),
              Wrap(spacing:8,children:[
                OutlinedButton(onPressed:encoding?null:()=>share(template!.archive.path),child:const Text('Share / save ZIP')),
                OutlinedButton(onPressed:encoding?null:shareTemplateAssets,child:const Text('Share all assets')),
              ]),
              ...template!.assets.map(templateAssetControls),
            ],
          ])
        ])))
    ]))));
}



