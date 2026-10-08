import 'dart:math';
import 'package:flutter_test/flutter_test.dart';
import '../lib/articulated_mesh.dart';
import '../lib/anchor_safety.dart';

Map<String,Point<double>> joints()=>{
  'leftShoulder':const Point(.35,.25),'rightShoulder':const Point(.65,.25),
  'leftHip':const Point(.40,.55),'rightHip':const Point(.60,.55),
  'leftElbow':const Point(.27,.38),'rightElbow':const Point(.73,.38),
  'leftWrist':const Point(.20,.47),'rightWrist':const Point(.80,.47),
  'leftKnee':const Point(.39,.72),'rightKnee':const Point(.61,.72),
  'leftAnkle':const Point(.38,.90),'rightAnkle':const Point(.62,.90),
};
void main(){
  test('portrait aspect rejects physical limb distortion hidden by normalized axes',(){
    final a=joints()..['leftElbow']=const Point(.20,.27)
      ..['leftWrist']=const Point(.10,.29);
    final b={...a,'leftElbow':const Point(.20,.31)};
    expect(qualifyAnchors(a,b).accepted,isTrue);
    expect(buildArticulatedMesh(a,b,observedLive:b,viewportAspect:.25),isNull);
  });
  test('invalid viewport aspect cannot build a mesh',(){
    final a=joints(),b={for(final e in a.entries)e.key:Point(e.value.x+.008,e.value.y)};
    for(final aspect in [double.nan,0.0,-1.0]){
      expect(buildArticulatedMesh(a,b,observedLive:b,viewportAspect:aspect),isNull);
    }
  });
  test('nearby observed pose creates bounded mesh and distinct residual',(){
    final a=joints(),live={for(final e in joints().entries)e.key:Point(e.value.x+.015,e.value.y)};
    final b={for(final e in a.entries)e.key:Point(e.value.x+.008,e.value.y)};
    final mesh=buildArticulatedMesh(a,b,observedLive:live)!;
    expect(mesh.triangles.length,96);
    expect(mesh.maximumShift,greaterThan(0));expect(mesh.maximumShift,lessThanOrEqualTo(.065));
    expect(mesh.residualError,lessThan(mesh.canonicalError));
    expect(mesh.source.first,mesh.destination.first);
    expect(qualifyMesh(mesh.source,mesh.destination,mesh.triangles),isTrue);
  });
  test('unchanged pose stays on cheaper rigid path',(){
    final a=joints();expect(buildArticulatedMesh(a,a,observedLive:a),isNull);
  });
  test('missing torso and invented live anchor cannot qualify',(){
    final a=joints()..remove('leftHip');
    expect(buildArticulatedMesh(a,a,observedLive:a),isNull);
    final full=joints(),live=joints()..remove('leftWrist');
    expect(buildArticulatedMesh(full,full,observedLive:live),isNull);
  });
  test('nonfinite, excess shift, limb reversal and collapse fall back',(){
    final a=joints();
    for(final replacement in [const Point(double.nan,.4),const Point(.5,.4),a['leftElbow']!]){
      final b={...a,'leftWrist':replacement};
      expect(buildArticulatedMesh(a,b,observedLive:a),isNull);
    }
    final folded=[const Point<double>(0,0),const Point<double>(1,0),const Point<double>(0,-1)];
    expect(qualifyMesh([const Point(0.0,0.0),const Point(1.0,0.0),const Point(0.0,1.0)],folded,[[0,1,2]]),isFalse);
    expect(qualifyMesh(folded,folded,[[0,1,7]]),isFalse);
    expect(qualifyMesh([...folded,const Point(double.nan,0)],
      [...folded,const Point(0.0,0.0)],[[0,1,2]]),isFalse);
  });
  test('mirrored and rotated anatomy remains finite and preserves orientation',(){
    for(final mirrored in [false,true]){
      final a=<String,Point<double>>{};
      for(final e in joints().entries){
        final x=(mirrored?1-e.value.x:e.value.x)-.5,y=e.value.y-.5;
        a[e.key]=Point(.5+x*cos(.08)-y*sin(.08),.5+x*sin(.08)+y*cos(.08));
      }
      final b={for(final e in a.entries)e.key:Point(e.value.x,e.value.y+.006)};
      expect(buildArticulatedMesh(a,b,observedLive:b),isNotNull);
    }
  });
}

