import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/domain.dart';
import 'package:pose_roulette/pose_fit.dart';

Map<String,PosePoint> basePose(){
  PosePoint p(double x,double y)=>PosePoint(x,y,0,1);
  return {
    'nose':p(.5,.14),
    'leftShoulder':p(.35,.30),'rightShoulder':p(.65,.30),
    'leftElbow':p(.26,.46),'rightElbow':p(.74,.46),
    'leftWrist':p(.21,.60),'rightWrist':p(.79,.60),
    'leftHip':p(.40,.56),'rightHip':p(.60,.56),
    'leftKnee':p(.39,.73),'rightKnee':p(.61,.73),
    'leftAnkle':p(.38,.94),'rightAnkle':p(.62,.94),
  };
}

void main(){
  test('inverted anatomical anchors reject adaptation without rewriting score',(){
    final target=basePose();
    target['leftShoulder']=const PosePoint(.49,.30,0,1);
    target['rightShoulder']=const PosePoint(.51,.30,0,1);
    final live=Map<String,PosePoint>.of(target);
    live['leftShoulder']=target['rightShoulder']!;
    live['rightShoulder']=target['leftShoulder']!;
    final result=comparePoses(target,live);
    expect(result.warp,isEmpty);
    expect(result.shape,greaterThan(65));
    expect(result.score,(result.shape*.78+result.framing*.22).round());
    expect(result.score,lessThan(100));
  });
  test('nonfinite torso cannot produce coaching or adaptation',(){
    final live=basePose();live['leftHip']=const PosePoint(double.nan,.56,0,1);
    final result=comparePoses(basePose(),live);
    expect(result.score,0);expect(result.warp,isEmpty);expect(result.adaptivePressure,0);
  });
  test('unmeasured wrist is omitted from scores and warp',(){
    final live=basePose();live['leftWrist']=const PosePoint(.21,.60,double.infinity,1);
    final result=comparePoses(basePose(),live);
    expect(result.perJoint.containsKey('leftWrist'),false);
    expect(result.warp.containsKey('leftWrist'),false);
    expect(result.visible,12);
  });
  test('adaptive guide remains canonical-score neutral',(){
    final target=basePose(),live=basePose();
    live['leftWrist']=const PosePoint(.17,.60,0,1);
    live['rightWrist']=const PosePoint(.83,.60,0,1);
    live['leftAnkle']=const PosePoint(.32,.94,0,1);
    live['rightAnkle']=const PosePoint(.68,.94,0,1);
    final result=comparePoses(target,live);
    expect(result.adaptiveX,greaterThan(1));
    expect(result.adaptiveX,lessThanOrEqualTo(1.10));
    expect(result.adaptivePressure,greaterThan(0));
    expect(result.score,lessThan(100));
  });

  test('adaptive guide refuses extreme spread drift',(){
    final target=basePose(),live=basePose();
    live['leftWrist']=const PosePoint(.02,.60,0,1);
    live['rightWrist']=const PosePoint(.98,.60,0,1);
    live['leftAnkle']=const PosePoint(.10,.94,0,1);
    live['rightAnkle']=const PosePoint(.90,.94,0,1);
    final result=comparePoses(target,live);
    expect(result.adaptiveX,1);
    expect(result.adaptivePressure,0);
    expect(result.warp,isEmpty);
  });
}
