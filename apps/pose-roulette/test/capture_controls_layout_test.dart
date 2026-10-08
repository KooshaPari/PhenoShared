import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/capture.dart';
import 'package:pose_roulette/domain.dart';

void main(){
  for(final textScale in <double>[1,1.6]){
    testWidgets('320px controls remain usable at text scale $textScale',(tester)async{
      tester.view.physicalSize=const Size(320,720);
      tester.view.devicePixelRatio=1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final messenger=TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
      for(final channel in const ['space.phenotype.pose/native',
        'google_mlkit_pose_detector','google_mlkit_selfie_segmenter']){
        messenger.setMockMethodCallHandler(MethodChannel(channel),(_)async=>null);
        addTearDown(()=>messenger.setMockMethodCallHandler(MethodChannel(channel),null));
      }
      await tester.pumpWidget(MaterialApp(
        builder:(context,child)=>MediaQuery(
          data:MediaQuery.of(context).copyWith(textScaler:TextScaler.linear(textScale)),child:child!),
        home:CapturePage(deck:Deck(),pose:Pose('layout','layout','/missing-controls-layout.jpg'),
          draw:null,initialMirror:false)));
      await tester.pump();
      expect(tester.takeException(),isNull);
      final selector=tester.widget<SegmentedButton<String>>(find.byType(SegmentedButton<String>));
      expect(selector.direction,textScale==1?Axis.horizontal:Axis.vertical);
      final scrollable=find.descendant(of:find.byKey(const ValueKey('capture-controls-scroll')),
        matching:find.byType(Scrollable));
      expect(scrollable,findsOneWidget);
      await tester.scrollUntilVisible(find.text('Coach'),100,scrollable:scrollable);
      await tester.tap(find.text('Coach'));await tester.pump();
      final dynamic state=tester.state(find.byType(CapturePage));
      expect(state.coachMode,'coach');
      expect(tester.widget<SegmentedButton<String>>(find.byType(SegmentedButton<String>)).selected,{'coach'});
      expect(tester.takeException(),isNull);
      await tester.scrollUntilVisible(find.text('Guide and camera controls'),150,scrollable:scrollable);
      await tester.tap(find.text('Guide and camera controls'));
      await tester.pump();
      await tester.pumpAndSettle(const Duration(milliseconds:50),
        EnginePhase.sendSemanticsUpdate,const Duration(seconds:2));
      await tester.scrollUntilVisible(find.text('Mirror guide'),150,scrollable:scrollable);
      await tester.pump();
      expect(find.text('Mirror guide').hitTestable(),findsOneWidget);
      expect(tester.getRect(scrollable).contains(tester.getCenter(find.text('Mirror guide'))),isTrue);
      await tester.tap(find.text('Mirror guide'));await tester.pump();
      expect(state.mirror,true);
      expect(tester.takeException(),isNull);
      await tester.scrollUntilVisible(find.text('Reset alignment'),100,scrollable:scrollable);
      expect(find.text('Reset alignment').hitTestable(),findsOneWidget);
      state.setGuideScale(1.3);state.setGuideAngle(.3);await tester.pump();
      await tester.tap(find.text('Reset alignment'));await tester.pump();
      expect(state.scale,1);expect(state.angle,0);
      expect(tester.takeException(),isNull);
      await tester.pumpWidget(const SizedBox());
    });
  }
}

