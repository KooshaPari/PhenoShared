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
    await tester.ensureVisible(find.text('Mirror guide'));
    await tester.tap(find.text('Mirror guide'));
    await tester.pump();
    expect(state.mirror,true);expect(state.guideEvidenceRevision,revision+1);
    expect(state.fit,isNull);expect(state.livePoints,isEmpty);expect(state.silhouetteMatch,isNull);
    expect(state.lastPoseEvidenceMs,0);expect(state.lastSilhouetteEvidenceMs,0);
    expect(state.tracking.state,TrackingState.search);
    expect(state.tracking.bodyAvailable(now),false);expect(state.tracking.shapeAvailable(now),false);
    await tester.pumpWidget(const SizedBox());
  });
}
