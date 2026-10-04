import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/domain.dart';
import 'package:pose_roulette/pose_semantics.dart';
import 'pose_fit_test.dart' show basePose;

void main(){
  test('quarter-turn preserves anatomical family and lateral spread metrics',(){
    final original=basePose();
    original['leftAnkle']=const PosePoint(.7,.94,0,1);
    original['rightAnkle']=const PosePoint(.3,.94,0,1);
    final rotated=original.map((k,p)=>MapEntry(k,PosePoint(p.y,1-p.x,p.z,p.confidence)));
    final before=describePose(original),after=describePose(rotated);
    expect(after.family,before.family);
    expect(after.metrics['armSpan'],closeTo(before.metrics['armSpan']!,1e-9));
    expect(after.metrics['stance'],closeTo(before.metrics['stance']!,1e-9));
    expect(after.family,contains('crossed-in-image'));
  });
  test('missing geometry stays explicitly unknown',(){
    final profile=describePose({});
    expect(profile.family,'unknown-posture|uncertain-arms|uncertain-legs');
    expect(profile.metrics['torsoTilt'],isNull);
    expect(profile.criticalJoints,isEmpty);
    expect(()=>jsonEncode(profile.json()),returnsNormally);
  });
  test('hidden wrists and knees never define compact arms or crossed legs',(){
    final pose=basePose()..remove('leftWrist')..remove('rightWrist')
      ..remove('leftKnee')..remove('rightKnee');
    pose['leftAnkle']=const PosePoint(.7,.94,0,1);
    pose['rightAnkle']=const PosePoint(.3,.94,0,1);
    final profile=describePose(pose);
    expect(profile.family,contains('uncertain-arms|uncertain-legs'));
    expect(profile.criticalJoints, isNot(contains('leftKnee')));
  });
  test('invalid confidence and nonfinite coordinates cannot enter semantic metrics',(){
    final pose=basePose();
    pose['leftWrist']=const PosePoint(.2,.6,0,double.nan);
    pose['rightKnee']=const PosePoint(double.infinity,.7,0,1);
    pose['rightWrist']=const PosePoint(.8,.6,0,1.2);
    final profile=describePose(pose);
    expect(profile.metrics['armSpan'],isNull);
    expect(profile.metrics['rightKnee'],isNull);
    expect(profile.confidence.containsKey('rightWrist'),false);
    expect(()=>jsonEncode(profile.json()),returnsNormally);
  });
  test('rotation describes screen orientation and not physical reclining',(){
    final pose=basePose().map((k,p)=>MapEntry(k,PosePoint(p.y,1-p.x,p.z,p.confidence)));
    final profile=describePose(pose);
    expect(profile.metrics['torsoTilt']!.abs(),closeTo(90,1e-6));
    expect(profile.family,startsWith('unknown-posture'));
    expect(profile.description, isNot(contains('reclining')));
  });
}
