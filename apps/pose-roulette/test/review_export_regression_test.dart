import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/domain.dart';
import 'package:pose_roulette/native.dart';
import 'package:pose_roulette/review.dart';

void main(){
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory root;
  setUp(()async{root=await Directory.systemTemp.createTemp('review-export-');});
  tearDown(()async{
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(Native.channel,null);
    await root.delete(recursive:true);
  });
  Future<Shot> shot()async{
    final photo=File('${root.path}/photo.png');
    await photo.writeAsBytes(base64Decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC'));
    return Shot(photo.path,photo.path,'Pose',Draw(winnerId:'1',wheelPath:'wheel.png',start:0,travel:32,target:0));
  }
  Future<void> open(WidgetTester tester,Shot source)async{
    await tester.pumpWidget(MaterialApp(home:ReviewPage(shot:source,root:root.path,wheelExists:(_)async=>true)));
    await tester.runAsync(()=>Future<void>.delayed(const Duration(milliseconds:30)));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Optional: spin → pose → photo video'));await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Make recap video'));
    await tester.tap(find.text('Make recap video'));await tester.pump();
    await tester.runAsync(()=>Future<void>.delayed(const Duration(milliseconds:30)));
    await tester.pump();
  }
  testWidgets('cancel keeps export locked until native completion and discards stale video',(tester)async{
    final pending=Completer<String>();String? output;var recaps=0,cancels=0;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(Native.channel,(call)async{
      if(call.method=='cancelRecap'){cancels++;return null;}
      if(call.method=='recap'){recaps++;output=(call.arguments as Map)['output'] as String;return pending.future;}
      return null;
    });
    await open(tester,(await tester.runAsync(shot))!);
    await tester.ensureVisible(find.text('Cancel video export'));
    await tester.tap(find.text('Cancel video export'));await tester.pump();
    expect(cancels,1);expect(recaps,1);expect(find.text('Make recap video'),findsNothing);
    expect(find.text('Cancelling export…'),findsWidgets);
    await tester.runAsync(()=>File(output!).writeAsBytes([1,2,3]));pending.complete(output!);
    await tester.runAsync(()=>Future<void>.delayed(const Duration(milliseconds:30)));
    await tester.pumpAndSettle();
    expect(find.text('Make recap video'),findsOneWidget);expect(find.text('MP4 ready. Save or share it as a second file.'),findsNothing);
    expect(File(output!).existsSync(),isFalse);
    await tester.pumpWidget(const SizedBox.shrink());
  });
  testWidgets('native success with empty output is rejected and cleaned',(tester)async{
    String? output;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(Native.channel,(call)async{
      if(call.method=='recap'){
        output=(call.arguments as Map)['output'] as String;
        await File(output!).writeAsBytes([]);return output;
      }
      return null;
    });
    await open(tester,(await tester.runAsync(shot))!);
    await tester.runAsync(()=>Future<void>.delayed(const Duration(milliseconds:30)));
    await tester.pumpAndSettle();
    expect(find.text('MP4 ready. Save or share it as a second file.'),findsNothing);
    expect(File(output!).existsSync(),isFalse);
    await tester.pumpWidget(const SizedBox.shrink());
  });
}
