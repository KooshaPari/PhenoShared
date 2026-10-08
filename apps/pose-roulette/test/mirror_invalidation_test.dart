import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/capture.dart';
import 'package:pose_roulette/domain.dart';
import 'package:pose_roulette/pose_fit.dart';
import 'package:pose_roulette/tracking.dart';

void main(){
  testWidgets('mirror button invalidates qualified scores and partial observations',(tester)async{
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      .setMockMethodCallHandler(const MethodChannel('space.phenotype.pose/native'),(_)async=>null);
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      .setMockMethodCallHandler(const MethodChannel('google_mlkit_pose_detector'),(_)async=>null);
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      .setMockMethodCallHandler(const MethodChannel('google_mlkit_selfie_segmenter'),(_)async=>null);
    await tester.pumpWidget(MaterialApp(home:CapturePage(deck:Deck(),
      pose:Pose('test','test','/missing-mirror-test.jpg'),draw:null,initialMirror:false)));
    final dynamic state=tester.state(find.byType(CapturePage));
    final controlsScrollable=find.descendant(
      of:find.byKey(const ValueKey('capture-controls-scroll')),matching:find.byType(Scrollable));
    expect(controlsScrollable,findsOneWidget);
    await tester.scrollUntilVisible(find.text('Guide and camera controls'),150,
      scrollable:controlsScrollable);
    await tester.tap(find.text('Guide and camera controls'));
    await tester.pump();
    await tester.pumpAndSettle(const Duration(milliseconds:50),
      EnginePhase.sendSemanticsUpdate,const Duration(seconds:2));
    await tester.scrollUntilVisible(find.text('Mirror guide'),150,
      scrollable:controlsScrollable);
    await tester.pump();
    expect(tester.takeException(),isNull);
    expect(find.text('Mirror guide').hitTestable(),findsOneWidget);
    expect(tester.getRect(controlsScrollable).contains(tester.getCenter(find.text('Mirror guide'))),isTrue);
    final now=DateTime.now().millisecondsSinceEpoch;
    for(var i=0;i<3;i++){
      state.tracking.observePose(frameAt:now-2+i,now:now,reliable:true);
      state.tracking.observeMask(frameAt:now-2+i,now:now,reliable:true);
    }
    state.fit=const FitResult(score:100,shape:100,framing:100,hint:'Hold',
      perJoint:{'leftWrist':1},visible:13,total:13);
    state.livePoints=<String,PosePoint>{'leftWrist':const PosePoint(.2,.3,0,1)};
    state.lastPoseEvidenceMs=now;state.lastSilhouetteEvidenceMs=now;
    expect(state.tracking.bodyAvailable(now),true);
    final revision=state.guideEvidenceRevision;
    await tester.tap(find.text('Mirror guide'));
    await tester.pump();
    expect(state.mirror,true);expect(state.guideEvidenceRevision,revision+1);
    expect(state.fit,isNull);expect(state.livePoints,isEmpty);expect(state.silhouetteMatch,isNull);
    expect(state.lastPoseEvidenceMs,0);expect(state.lastSilhouetteEvidenceMs,0);
    expect(state.tracking.state,TrackingState.search);
    expect(state.tracking.bodyAvailable(now),false);expect(state.tracking.shapeAvailable(now),false);
    // Geometry edits also change the reference being scored. Seed evidence
    // anew before each edit so these checks cannot pass from the first reset.
    for(final edit in <VoidCallback>[
      ()=>state.setGuideScale(1.3),()=>state.setGuideAngle(.3),()=>state.resetGuideAlignment(),
    ]){
      for(var i=0;i<3;i++)state.tracking.observePose(frameAt:now+1+i,now:now+3,reliable:true);
      state.fit=const FitResult(score:100,shape:100,framing:100,hint:'Hold',
        perJoint:{'leftWrist':1},visible:13,total:13);
      state.livePoints=<String,PosePoint>{'leftWrist':const PosePoint(.2,.3,0,1)};
      state.lastPoseEvidenceMs=now+3;
      expect(state.tracking.bodyAvailable(now+3),true);
      final oldRevision=state.guideEvidenceRevision;
      edit();await tester.pump();
      expect(state.guideEvidenceRevision,oldRevision+1);
      expect(state.fit,isNull);expect(state.livePoints,isEmpty);
      expect(state.tracking.bodyAvailable(now+3),false);
    }
    expect(state.scale,1);expect(state.angle,0);
    await tester.pumpWidget(const SizedBox());
  });
}


