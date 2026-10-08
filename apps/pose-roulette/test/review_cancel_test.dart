import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/domain.dart';
import 'package:pose_roulette/review.dart';

void main(){
  testWidgets('cancel during wheel preflight prevents later native recap dispatch',(tester)async{
    final directory=Directory.systemTemp.createTempSync('review-cancel-');
    addTearDown(()=>directory.deleteSync(recursive:true));
    final photo=File('${directory.path}/photo.png')..writeAsBytesSync(base64Decode(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='));
    final first=Completer<bool>(),second=Completer<bool>();var checks=0;
    final calls=<String>[];
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      .setMockMethodCallHandler(const MethodChannel('space.phenotype.pose/native'),(call)async{
        calls.add(call.method);
        if(call.method=='recap')return (call.arguments as Map)['output'];
        return null;
      });
    addTearDown(()=>TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      .setMockMethodCallHandler(const MethodChannel('space.phenotype.pose/native'),null));
    await tester.pumpWidget(MaterialApp(home:ReviewPage(root:directory.path,
      shot:Shot(photo.path,photo.path,'Test',Draw(winnerId:'test',wheelPath:'wheel.png',start:0,travel:30,target:1)),
      wheelExists:(_)=>checks++==0?first.future:second.future)));
    final scrollable=find.descendant(of:find.byType(SingleChildScrollView),
      matching:find.byType(Scrollable)).first;
    Future<void> reveal(Finder target)async{
      await tester.scrollUntilVisible(target,100,scrollable:scrollable);
      await tester.pump();
    }
    final tile=find.text('Optional: spin → pose → photo video');
    await reveal(tile);await tester.tap(tile);
    await tester.pump(const Duration(milliseconds:300));
    await reveal(find.text('Make recap video'));
    await tester.tap(find.text('Make recap video'));await tester.pump();
    expect(checks,1);expect(calls, isNot(contains('recap')));
    await reveal(find.text('Cancel video export'));
    await tester.tap(find.text('Cancel video export'));await tester.pump();
    expect(calls,contains('cancelRecap'));
    // Start a successor before the cancelled IO completes. The old generation
    // must neither dispatch nor reset the successor's encoding flag.
    await reveal(find.text('Make recap video'));
    await tester.tap(find.text('Make recap video'));await tester.pump();
    expect(checks,2);
    first.complete(true);await tester.pump();
    expect(calls.where((c)=>c=='recap'),isEmpty);
    expect(find.text('Cancel video export'),findsOneWidget);
    second.complete(true);await tester.pump();await tester.pump();
    expect(calls.where((c)=>c=='recap').length,1);
    expect(find.text('MP4 ready. Save or share it as a second file.'),findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });
}
