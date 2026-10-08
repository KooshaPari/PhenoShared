import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:crypto/crypto.dart';
import 'domain.dart';

typedef SegmentRenderer = Future<String> Function(Map<String,dynamic> input);

class TemplatePack {
  const TemplatePack(this.archive,this.assets,this.warnings);
  final File archive;
  final List<File> assets;
  final List<String> warnings;
}

/// Copies source bytes unchanged, renders ordered silent clips and publishes a
/// relative-path manifest. Video failure retains the usable source-photo pack.
Future<TemplatePack> createTemplatePack(Shot shot,Directory directory,
    {required SegmentRenderer render,String style='snap',bool Function()? cancelled})async{
  void check(){if(cancelled?.call()==true)throw StateError('Template export cancelled.');}
  check();
  if(await directory.exists())throw StateError('Use a fresh template export directory.');
  await directory.create(recursive:true);
  final assets=<File>[],warnings=<String>[],entries=<Map<String,dynamic>>[];
  Future<File> source(String path,String stem)async{
    check();final original=File(path);
    if(!await original.exists())throw FileSystemException('Source asset unavailable',path);
    final extension=original.uri.pathSegments.last.split('.').last.toLowerCase();
    final safeExtension=RegExp(r'^[a-z0-9]{1,8}$').hasMatch(extension)?extension:'bin';
    final destination=File('${directory.path}/$stem.$safeExtension');
    await copyOriginal(original,destination);check();assets.add(destination);return destination;
  }
  Future<void> record(File file,String role,{double? duration,int? order})async{
    check();
    final bytes=await file.length();check();
    final digest=await sha256.bind(file.openRead().map((chunk){check();return chunk;})).first;
    check();
    entries.add({'file':file.uri.pathSegments.last,'role':role,'bytes':bytes,'sha256':digest.toString(),
      if(duration!=null)'durationSeconds':duration,if(order!=null)'order':order});
  }
  try{
    final reference=await source(shot.referencePath,'reference-original');
    final photo=await source(shot.path,'photo-original');
    await record(reference,'reference-original');await record(photo,'photo-original');
    final draw=shot.draw;
    if(draw==null){warnings.add('No recorded draw: no spin or replacement spin was created.');}
    else if(!draw.start.isFinite||!draw.travel.isFinite||!draw.target.isFinite||draw.travel<0){
      warnings.add('Recorded draw geometry is invalid: video clips were omitted.');
    }else if(!await File(draw.wheelPath).exists()){
      warnings.add('Recorded wheel snapshot unavailable: video clips were omitted.');
    }else{
      final wheel=await source(draw.wheelPath,'wheel-original');await record(wheel,'wheel-original');
      const segments=[('spin',61/24),('reference',31/24),('final',62/24)];
      for(var i=0;i<segments.length;i++){
        check();final segment=segments[i];
        final file=File('${directory.path}/0${i+1}-${segment.$1}.mp4');
        try{
          final result=await render({'wheel':wheel.path,'reference':reference.path,'photo':photo.path,
            'start':draw.start,'travel':draw.travel,'target':draw.target,'style':style,
            'segment':segment.$1,'output':file.path});check();
          if(result!=file.path||!await file.exists()||await file.length()==0)throw StateError('Encoder did not return a complete ${segment.$1} clip.');
          await record(file,'${segment.$1}-clip',duration:segment.$2,order:i+1);
          check();assets.add(file);
        }catch(e){
          assets.removeWhere((asset)=>asset.path==file.path);
          entries.removeWhere((entry)=>entry['file']==file.uri.pathSegments.last);
          check();try{if(await file.exists())await file.delete();}on FileSystemException{/* Unlisted partial file is never exported. */}
          warnings.add('${segment.$1} clip could not be encoded; original photos retained.');
        }
      }
    }
    check();final manifest=File('${directory.path}/manifest.json');
    await manifest.writeAsString(const JsonEncoder.withIndent('  ').convert({
      'format':'pose-roulette-template-pack','version':1,'poseName':shot.poseName,
      'video':{'width':720,'height':1280,'fps':24,'codec':'H.264','audio':false,'style':style},
      'timeline':['spin-clip','reference-clip','final-clip'],
      'originalsUnmodified':true,'assets':entries,'warnings':warnings,
      if(draw!=null&&draw.start.isFinite&&draw.travel.isFinite&&draw.target.isFinite&&draw.travel>=0)'draw':{'winnerId':draw.winnerId,'start':draw.start,'travel':draw.travel,'target':draw.target},
      'instructions':'Import available numbered clips into your editor in filename order. Audio is optional and added by you. Original stills are included separately.'}),flush:true);
    assets.add(manifest);check();
    final archive=File('${directory.path}.zip');await writeStoredZip(archive,assets,cancelled:cancelled);check();
    return TemplatePack(archive,List.unmodifiable(assets),List.unmodifiable(warnings));
  }catch(_){
    try{await directory.delete(recursive:true);}catch(_){}
    final archive=File('${directory.path}.zip');try{if(await archive.exists())await archive.delete();}catch(_){}
    rethrow;
  }
}

/// Streaming ZIP32 with stored entries; no extra package or video-sized buffer.
Future<void> writeStoredZip(File destination,List<File> files,{bool Function()? cancelled})async{
  void check(){if(cancelled?.call()==true)throw StateError('Template export cancelled.');}
  check();
  final names=<String>{},central=<Uint8List>[];
  final output=await destination.open(mode:FileMode.write);
  Uint8List header(List<int> values,List<int> widths){
    final data=ByteData(widths.fold<int>(0,(a,b)=>a+b));var cursor=0;
    for(var i=0;i<values.length;i++){if(widths[i]==2){data.setUint16(cursor,values[i],Endian.little);}else{data.setUint32(cursor,values[i],Endian.little);}cursor+=widths[i];}
    return data.buffer.asUint8List();
  }
  try{
    if(files.length>65535)throw StateError('Too many ZIP assets.');
    for(final file in files){
      check();final name=file.uri.pathSegments.last;
      if(name.isEmpty||name.contains('..')||RegExp(r'[/\\:\x00-\x1f\x7f]').hasMatch(name)||!names.add(name))throw StateError('Unsafe or duplicate ZIP asset.');
      final encoded=utf8.encode(name),size=await file.length(),offset=await output.position();check();
      if(encoded.length>65535||size>=0xffffffff||offset>=0xffffffff)throw StateError('Template pack exceeds ZIP32 limits.');
      // Data descriptor permits CRC calculation while streaming exactly once.
      await output.writeFrom(header([0x04034b50,20,0x808,0,0,0,0,0,0,encoded.length,0],[4,2,2,2,2,2,4,4,4,2,2]));
      await output.writeFrom(encoded);var crc=0xffffffff,count=0;
      await for(final chunk in file.openRead()){
        check();count+=chunk.length;
        for(final byte in chunk){crc^=byte;for(var bit=0;bit<8;bit++){crc=(crc&1)!=0?0xedb88320^(crc>>1):crc>>1;}}
        await output.writeFrom(chunk);check();
      }
      check();if(count!=size)throw StateError('An asset changed during export.');
      crc=(crc^0xffffffff)&0xffffffff;
      await output.writeFrom(header([0x08074b50,crc,size,size],[4,4,4,4]));
      central.add(Uint8List.fromList([...header([0x02014b50,20,20,0x808,0,0,0,crc,size,size,encoded.length,0,0,0,0,0,offset],[4,2,2,2,2,2,2,4,4,4,2,2,2,2,2,4,4]),...encoded]));
    }
    check();final offset=await output.position();for(final entry in central){check();await output.writeFrom(entry);check();}
    final length=(await output.position())-offset;
    if(offset>=0xffffffff||length>=0xffffffff)throw StateError('Template pack exceeds ZIP32 limits.');
    check();await output.writeFrom(header([0x06054b50,0,0,files.length,files.length,length,offset,0],[4,2,2,2,2,4,4,2]));
    await output.flush();check();
    await output.close();check();
  }catch(_){try{await output.close();}catch(_){}
    try{if(await destination.exists())await destination.delete();}catch(_){}rethrow;}

}
