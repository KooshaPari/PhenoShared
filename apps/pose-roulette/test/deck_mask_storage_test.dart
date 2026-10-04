import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/domain.dart';

void main(){
  late Directory directory;
  setUp(()async{directory=await Directory.systemTemp.createTemp('pose-mask-store-');});
  tearDown(()async{await directory.delete(recursive:true);});
  Future<void> reference()async{await File('${directory.path}/123.png').writeAsBytes([1]);}
  test('unique manual and quality filenames survive real save/reload',()async{
    await reference();
    for(final name in ['123-manual-456.png','123-mask-quality-789.png']){
      final path='${directory.path}/$name';await File(path).writeAsBytes([2]);
      final deck=Deck()..directory=directory;
      deck.poses.add(Pose('123','Reference','${directory.path}/123.png',maskPath:path));
      await deck.save();
      final reloaded=Deck();await reloaded.load(storageDirectory:directory);
      expect(reloaded.poses.single.maskPath,path);
      expect(jsonDecode(await File('${directory.path}/deck.json').readAsString())['poses'][0]['maskPath'],name);
      deck.dispose();reloaded.dispose();
    }
  });
  test('legacy masked flag reloads fixed filename',()async{
    await reference();await File('${directory.path}/123-mask.png').writeAsBytes([2]);
    await File('${directory.path}/deck.json').writeAsString(jsonEncode({'poses':[{'id':'123','masked':true}]}));
    final deck=Deck();await deck.load(storageDirectory:directory);
    expect(deck.poses.single.maskPath,'${directory.path}/123-mask.png');deck.dispose();
  });
  test('unsafe or missing explicit paths cannot revive legacy mask',()async{
    await reference();await File('${directory.path}/123-mask.png').writeAsBytes([2]);
    for(final path in ['../123-mask.png','/tmp/123-mask.png','123-manual-missing.png','999-mask.png']){
      await File('${directory.path}/deck.json').writeAsString(jsonEncode({'poses':[{'id':'123','masked':true,'maskPath':path}]}));
      final deck=Deck();await deck.load(storageDirectory:directory);
      expect(deck.poses.single.maskPath,isNull);deck.dispose();
    }
  });
  test('queued saves retain the latest mask snapshot',()async{
    await reference();
    final first='${directory.path}/123-manual-1.png',last='${directory.path}/123-manual-2.png';
    await File(first).writeAsBytes([2]);await File(last).writeAsBytes([3]);
    final deck=Deck()..directory=directory;
    final pose=Pose('123','Reference','${directory.path}/123.png',maskPath:first);deck.poses.add(pose);
    final oldSave=deck.save();pose.maskPath=last;final newSave=deck.save();
    await Future.wait([oldSave,newSave]);
    final reloaded=Deck();await reloaded.load(storageDirectory:directory);
    expect(reloaded.poses.single.maskPath,last);deck.dispose();reloaded.dispose();
  });
  test('mask symlink outside deck storage is rejected',()async{
    await reference();
    final outside=await Directory.systemTemp.createTemp('pose-outside-');
    try{
      final target=File('${outside.path}/mask.png');await target.writeAsBytes([2]);
      await Link('${directory.path}/123-manual-link.png').create(target.path);
      await File('${directory.path}/deck.json').writeAsString(jsonEncode({'poses':[{'id':'123','masked':true,'maskPath':'123-manual-link.png'}]}));
      final deck=Deck();await deck.load(storageDirectory:directory);
      expect(deck.poses.single.maskPath,isNull);deck.dispose();
    }finally{await outside.delete(recursive:true);}
  });
}
