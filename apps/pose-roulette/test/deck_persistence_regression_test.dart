import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/domain.dart';

void main(){
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory root;
  setUp(()async{root=await Directory.systemTemp.createTemp('deck-persistence-');});
  tearDown(()async{await root.delete(recursive:true);});
  Future<Deck> populate()async{
    final deck=Deck();await deck.load(storageDirectory:Directory('${root.path}/old'));
    for(final name in ['1.png','spin-2.png','photo-3.jpg']){
      await File('${deck.root}/$name').writeAsBytes([1,2,3]);
    }
    final pose=Pose('1','Original pose','${deck.root}/1.png');deck.poses.add(pose);
    deck.lastId=pose.id;
    deck.lastDraw=Draw(winnerId:pose.id,wheelPath:'${deck.root}/spin-2.png',start:0,travel:32,target:1);
    deck.lastShot=Shot('${deck.root}/photo-3.jpg',pose.path,pose.name,deck.lastDraw);
    await deck.save();return deck;
  }
  test('current snapshots use deck-relative photo, reference and spin paths',()async{
    final deck=await populate();
    final j=jsonDecode(await File('${deck.root}/deck.json').readAsString()) as Map;
    expect(j['lastDraw']['wheelPath'],'spin-2.png');
    expect(j['lastShot']['path'],'photo-3.jpg');
    expect(j['lastShot']['referencePath'],'1.png');
    expect(j['lastShot']['draw']['wheelPath'],'spin-2.png');
  });
  for(final legacy in [false,true]){
    test('${legacy?'legacy absolute':'relative'} snapshots survive sandbox relocation',()async{
      final deck=await populate();
      if(legacy){
        final j=jsonDecode(await File('${deck.root}/deck.json').readAsString()) as Map;
        j['lastDraw']=deck.lastDraw!.json();j['lastShot']=deck.lastShot!.json();
        await File('${deck.root}/deck.json').writeAsString(jsonEncode(j));
      }
      final relocated=await deck.directory.rename('${root.path}/new');
      final loaded=Deck();await loaded.load(storageDirectory:relocated);
      expect(loaded.lastShot,isNotNull);
      expect(loaded.lastShot!.path,'${relocated.path}/photo-3.jpg');
      expect(loaded.lastShot!.referencePath,'${relocated.path}/1.png');
      expect(loaded.lastShot!.draw!.wheelPath,'${relocated.path}/spin-2.png');
      expect(loaded.lastDraw!.wheelPath,'${relocated.path}/spin-2.png');
      expect(await File(loaded.lastShot!.path).readAsBytes(),[1,2,3]);
    });
  }
  test('bad optional mask and preparation do not hide imported valid photos',()async{
    // A real 1x1 PNG exercises the image-decoding import path.
    const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC';
    final source=File('${root.path}/import.json');
    await source.writeAsString(jsonEncode({'format':'pose-roulette','version':1,
      'lastIndex':1,'photos':[
        {'name':'Bad mask','image':image,'mask':'not a data URI','used':true},
        {'name':'Bad prep','image':image,'preparation':{'landmarks':{'leftShoulder':{'x':'invalid','y':0}}}}
      ]}));
    final deck=Deck();await deck.load(storageDirectory:Directory('${root.path}/deck'));
    expect(await deck.importDeck(source),2);
    expect(deck.poses,hasLength(2));expect(deck.poses.first.used,isTrue);
    expect(deck.selected!.name,'Bad prep');
    final restored=Deck();await restored.load(storageDirectory:deck.directory);
    expect(restored.poses,hasLength(2));expect(restored.selected!.name,'Bad prep');
  });
}
