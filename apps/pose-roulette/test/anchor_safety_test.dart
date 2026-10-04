import 'dart:math';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/anchor_safety.dart';

Map<String,Point<double>> torso()=>{
  'leftShoulder':const Point(.4,.3),'rightShoulder':const Point(.6,.3),
  'leftHip':const Point(.42,.6),'rightHip':const Point(.58,.6),
};
void main(){
  test('distributed adaptation energy rejects individually bounded shifts',(){
    final source=torso();
    final excessive=source.map((k,p)=>MapEntry(k,Point(p.x+.05,p.y)));
    // Every point moves less than the .065 local limit; triangles retain
    // their orientation and area. The independent total-energy budget still
    // protects canonical rigid fallback from broad guide displacement.
    expect(qualifyAnchors(source,excessive).reason,'adaptation-energy');
    final bounded=source.map((k,p)=>MapEntry(k,Point(p.x+.04,p.y)));
    final result=qualifyAnchors(source,bounded);
    expect(result.accepted,true);
    expect(result.meanSquaredDisplacement,closeTo(.0016,1e-12));
  });
  test('preserved limb length cannot authorize large local angular adaptation',(){
    final source=torso()
      ..['leftElbow']=const Point(.3,.4)
      ..['leftWrist']=const Point(.3,.5);
    final adapted=Map<String,Point<double>>.of(source)
      ..['leftWrist']=const Point(.36,.48);
    expect(source['leftElbow']!.distanceTo(source['leftWrist']!),
      closeTo(adapted['leftElbow']!.distanceTo(adapted['leftWrist']!),1e-9));
    expect(qualifyAnchors(source,adapted).reason,'bone-direction');
  });
  test('small limb adjustment remains admissible',(){
    final source=torso()
      ..['leftElbow']=const Point(.3,.4)
      ..['leftWrist']=const Point(.3,.5);
    final adapted=Map<String,Point<double>>.of(source)
      ..['leftWrist']=const Point(.31,.5);
    expect(qualifyAnchors(source,adapted).accepted,true);
  });
  test('small rigid translation qualifies anchors',(){
    final source=torso();
    final shifted=source.map((k,p)=>MapEntry(k,Point(p.x+.02,p.y+.01)));
    final result=qualifyAnchors(source,shifted);
    expect(result.accepted,true);
    expect(result.maxDisplacement,closeTo(sqrt(.0005),1e-9));
  });
  test('nonfinite anchors fail closed',(){
    final changed=torso()..['leftHip']=const Point(double.nan,.6);
    expect(qualifyAnchors(torso(),changed).reason,'nonfinite');
  });
  test('excessive displacement fails closed',(){
    final changed=torso()..['leftHip']=const Point(.6,.6);
    expect(qualifyAnchors(torso(),changed).reason,'displacement');
  });
  test('mirrored control lattice cannot invert torso',(){
    final source=torso();
    final changed=source.map((k,p)=>MapEntry(k,Point(1-p.x,p.y)));
    expect(qualifyAnchors(source,changed,displacementLimit:.3).reason,'inversion');
  });
  test('local collapse is rejected even within displacement bounds',(){
    final source=torso();
    final changed=source.map((k,p)=>MapEntry(k,Point(.5+(p.x-.5)*.5,p.y)));
    expect(qualifyAnchors(source,changed).reason,'area-distortion');
  });
  test('partial torso cannot authorize deformation',(){
    final source=torso()..remove('leftHip');
    expect(qualifyAnchors(source,source).reason,'missing-torso');
  });
}
