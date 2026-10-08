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
        if(call.method=='recap'){
          final output=(call.arguments as Map)['output'] as String;
          File(output).writeAsBytesSync([1,2,3]);return output;
        }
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
    Future<void> tapControl(String label)async{
      final button=find.ancestor(of:find.text(label),
        matching:find.byWidgetPredicate((widget)=>widget is ButtonStyleButton)).first;
      await reveal(button);
      expect(button.hitTestable(),findsOneWidget,reason:'$label must be reachable before tapping');
      expect(tester.getRect(scrollable).contains(tester.getCenter(button)),true,
        reason:'$label center must be inside the controls viewport');
      await tester.tap(button);await tester.pump();
    }
    final tile=find.text('Optional: spin → pose → photo video');
    await reveal(tile);await tester.tap(tile);
    // Start the expansion animation clock before advancing its duration.
    await tester.pump();
    await tester.pump(const Duration(milliseconds:400));
    await tester.pump();
    await tapControl('Make recap video');
    expect(checks,1);expect(calls, isNot(contains('recap')));
    await tapControl('Cancel video export');
    expect(calls,contains('cancelRecap'));
    // Cancellation must retain the in-flight lock until the old operation
    // settles, so a successor cannot collide with native cancellation.
    expect(find.text('Make recap video'),findsNothing);
    expect(find.text('Cancelling export…'),findsOneWidget);
    first.complete(true);await tester.pump();await tester.pump();
    expect(calls.where((c)=>c=='recap'),isEmpty);
    await tapControl('Make recap video');
    expect(checks,2);
    expect(find.text('Cancel video export'),findsOneWidget);
    second.complete(true);await tester.pump();
    await tester.runAsync(()=>Future<void>.delayed(const Duration(milliseconds:30)));
    await tester.pump();await tester.pump();
    expect(calls.where((c)=>c=='recap').length,1);
    expect(find.text('MP4 ready. Save or share it as a second file.'),findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });
}

