import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/domain.dart';
import 'package:pose_roulette/template_pack.dart';

void main(){
  late Directory root;
  setUp(()async{root=await Directory.systemTemp.createTemp('pose-pack-test-');});
  tearDown(()async{await root.delete(recursive:true);});
  Future<File> asset(String name,List<int> bytes)async=>File('${root.path}/$name')..writeAsBytesSync(bytes);
  Future<Shot> shot({bool draw=true})async{
    final reference=await asset('ref.png',[1,2,3,4]),photo=await asset('photo.jpg',[5,6,7]);
    final wheel=await asset('wheel.png',[8,9]);
    return Shot(photo.path,reference.path,'Pose',draw?Draw(winnerId:'1',wheelPath:wheel.path,start:.2,travel:32,target:.8):null);
  }
  Map<String,List<int>> unzipStored(Uint8List bytes){
    final b=ByteData.sublistView(bytes),result=<String,List<int>>{};
    // Central directory contains exact stored sizes, including descriptor CRC.
    var p=bytes.length-22;
    expect(b.getUint32(p,Endian.little),0x06054b50);
    final count=b.getUint16(p+10,Endian.little);p=b.getUint32(p+16,Endian.little);
    for(var i=0;i<count;i++){
      expect(b.getUint32(p,Endian.little),0x02014b50);
      final size=b.getUint32(p+24,Endian.little),nl=b.getUint16(p+28,Endian.little),offset=b.getUint32(p+42,Endian.little);
      final name=utf8.decode(bytes.sublist(p+46,p+46+nl));
      final start=offset+30+b.getUint16(offset+26,Endian.little)+b.getUint16(offset+28,Endian.little);
      expect(b.getUint32(start+size,Endian.little),0x08074b50);
      expect(b.getUint32(start+size+4,Endian.little),b.getUint32(p+16,Endian.little));
      result[name]=bytes.sublist(start,start+size);p+=46+nl+b.getUint16(p+30,Endian.little)+b.getUint16(p+32,Endian.little);
    }
    return result;
  }
  test('pack orders real spin clips and preserves source bytes in ZIP',()async{
    final source=await shot(),calls=<Map<String,dynamic>>[];
    final result=await createTemplatePack(source,Directory('${root.path}/export'),render:(input)async{
      calls.add(input);await File(input['output'] as String).writeAsBytes([42,calls.length]);return input['output'] as String;
    });
    expect(calls.map((e)=>e['segment']),['spin','reference','final']);
    expect(calls.every((e)=>e['start']==.2&&e['travel']==32&&e['target']==.8),isTrue);
    final files=unzipStored(await result.archive.readAsBytes());
    expect(files['reference-original.png'],[1,2,3,4]);expect(files['photo-original.jpg'],[5,6,7]);
    final manifest=jsonDecode(utf8.decode(files['manifest.json']!)) as Map;
    expect(manifest['video']['audio'],false);
    final clips=(manifest['assets'] as List).where((e)=>e['order']!=null).toList();
    expect(clips.map((e)=>e['file']),['01-spin.mp4','02-reference.mp4','03-final.mp4']);
    expect(clips.map((e)=>e['order']),[1,2,3]);expect(result.warnings,isEmpty);
    expect(await File(source.path).readAsBytes(),[5,6,7]);
  });
  test('no draw exports source pack without inventing spin',()async{
    var calls=0;final result=await createTemplatePack(await shot(draw:false),Directory('${root.path}/export'),render:(_)async{calls++;throw StateError('unexpected');});
    expect(calls,0);expect(result.warnings,hasLength(1));
    expect(unzipStored(await result.archive.readAsBytes()).keys,['reference-original.png','photo-original.jpg','manifest.json']);
  });
  test('failed partial clip is removed; other clips and originals remain shareable',()async{
    final result=await createTemplatePack(await shot(),Directory('${root.path}/export'),render:(input)async{
      await File(input['output'] as String).writeAsBytes([9]);
      if(input['segment']=='reference')throw StateError('encoder failed');return input['output'] as String;
    });
    expect(result.warnings,hasLength(1));final files=unzipStored(await result.archive.readAsBytes());
    expect(files.containsKey('02-reference.mp4'),false);expect(files.containsKey('03-final.mp4'),true);
  });
  test('cancellation deletes partial pack and never changes sources',()async{
    final source=await shot();var cancelled=false;
    await expectLater(createTemplatePack(source,Directory('${root.path}/export'),cancelled:()=>cancelled,render:(input)async{
      await File(input['output'] as String).writeAsBytes([9]);cancelled=true;return input['output'] as String;
    }),throwsStateError);
    expect(await Directory('${root.path}/export').exists(),false);expect(await File(source.path).readAsBytes(),[5,6,7]);
  });
  test('missing wheel retains source pack without substituting a spin',()async{
    final source=await shot();await File(source.draw!.wheelPath).delete();
    var calls=0;final result=await createTemplatePack(source,Directory('${root.path}/export'),render:(_)async{calls++;throw StateError('unexpected');});
    expect(calls,0);expect(result.warnings,hasLength(1));
    expect(unzipStored(await result.archive.readAsBytes()).containsKey('wheel-original.png'),false);
  });
  test('invalid draw geometry exports originals without invented clips',()async{
    final source=await shot();
    final invalid=Shot(source.path,source.referencePath,source.poseName,Draw(
      winnerId:'1',wheelPath:source.draw!.wheelPath,start:double.nan,travel:32,target:.8));
    var calls=0;final result=await createTemplatePack(invalid,Directory('${root.path}/export'),render:(_)async{calls++;throw StateError('unexpected');});
    expect(calls,0);expect(result.warnings,hasLength(1));
    expect(unzipStored(await result.archive.readAsBytes()).keys,['reference-original.png','photo-original.jpg','manifest.json']);
  });
  test('ZIP CRC32 and stored bytes match standard known vector',()async{
    final file=await asset('crc.txt',utf8.encode('123456789'));final zip=File('${root.path}/crc.zip');
    await writeStoredZip(zip,[file]);final bytes=await zip.readAsBytes();final b=ByteData.sublistView(bytes);
    final central=b.getUint32(bytes.length-22+16,Endian.little);
    expect(b.getUint32(central+16,Endian.little),0xcbf43926);
    expect(unzipStored(bytes)['crc.txt'],utf8.encode('123456789'));
  });
  test('duplicate ZIP names delete incomplete archive',()async{
    final file=await asset('same.txt',[1]);final zip=File('${root.path}/bad.zip');
    await expectLater(writeStoredZip(zip,[file,file]),throwsStateError);expect(await zip.exists(),false);
  });
  test('clip hash failure rolls back asset and manifest without losing source pack',()async{
    final source=await shot(),parentZone=Zone.current;
    final result=await IOOverrides.runZoned(()=>createTemplatePack(source,Directory('${root.path}/export'),render:(input)async{
      await File(input['output'] as String).writeAsBytes([9]);return input['output'] as String;
    }),createFile:(path){
      final file=parentZone.run(()=>File(path));
      return path.endsWith('02-reference.mp4')?ReadOverrideFile(file,()=>Stream<List<int>>.error(const FileSystemException('Injected hash read failure'))):file;
    });
    expect(result.warnings,hasLength(1));
    expect(result.assets.every((asset)=>asset.uri.pathSegments.last!='02-reference.mp4'),true);
    final files=unzipStored(await result.archive.readAsBytes());
    expect(files.containsKey('02-reference.mp4'),false);expect(files['photo-original.jpg'],[5,6,7]);
    final manifest=jsonDecode(utf8.decode(files['manifest.json']!)) as Map;
    expect((manifest['assets'] as List).any((entry)=>entry['file']=='02-reference.mp4'),false);
    expect(files.containsKey('03-final.mp4'),true);
  });
  test('ZIP cancellation during streamed payload deletes incomplete archive',()async{
    final file=await asset('stream.bin',[1,2,3,4]);var cancelled=false,readChunks=0;
    Stream<List<int>> chunks()async*{
      readChunks++;yield [1,2];
      cancelled=true;readChunks++;yield [3,4];
    }
    final output=File('${root.path}/cancelled.zip');
    await expectLater(writeStoredZip(output,[ReadOverrideFile(file,chunks)],cancelled:()=>cancelled),throwsStateError);
    expect(readChunks,2);expect(await output.exists(),false);expect(await file.readAsBytes(),[1,2,3,4]);
  });
  test('cancellation during clip hash deletes work pack but preserves originals',()async{
    final source=await shot(),parentZone=Zone.current;var cancelled=false;
    Stream<List<int>> chunks()async*{cancelled=true;yield [9];}
    await expectLater(IOOverrides.runZoned(()=>createTemplatePack(source,Directory('${root.path}/export'),
      cancelled:()=>cancelled,render:(input)async{
        await File(input['output'] as String).writeAsBytes([9]);return input['output'] as String;
      }),createFile:(path){
        final file=parentZone.run(()=>File(path));
        return path.endsWith('01-spin.mp4')?ReadOverrideFile(file,chunks):file;
      }),throwsStateError);
    expect(await Directory('${root.path}/export').exists(),false);expect(await File(source.path).readAsBytes(),[5,6,7]);
  });
  test('ZIP rejects separator and drive-style basenames',()async{
    for(final name in [r'unsafe\name.bin','C:payload.bin']){
      final file=await asset(name,[1]),output=File('${root.path}/unsafe.zip');
      await expectLater(writeStoredZip(output,[file]),throwsStateError);expect(await output.exists(),false);
    }
  });

}


/// Filesystem fault injection stays at actual file-read boundaries.
class ReadOverrideFile implements File {
  ReadOverrideFile(this.delegate,this.read);
  final File delegate;
  final Stream<List<int>> Function() read;
  @override String get path=>delegate.path;
  @override Uri get uri=>delegate.uri;
  @override Future<bool> exists()=>delegate.exists();
  @override Future<int> length()=>delegate.length();
  @override Stream<List<int>> openRead([int? start,int? end])=>read();
  @override Future<File> writeAsBytes(List<int> bytes,{FileMode mode=FileMode.write,bool flush=false})=>delegate.writeAsBytes(bytes,mode:mode,flush:flush);
  @override Future<FileSystemEntity> delete({bool recursive=false})=>delegate.delete(recursive:recursive);
  @override dynamic noSuchMethod(Invocation invocation)=>throw UnsupportedError('Unexpected file operation: ${invocation.memberName}');
}
