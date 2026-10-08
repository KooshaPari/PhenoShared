import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/domain.dart';
import 'package:pose_roulette/joint_detail.dart';
import 'package:pose_roulette/pose_fit.dart';

void main(){
  test('requested reflection and front preview have separate anatomical parity',(){
    const source={'leftWrist':PosePoint(.2,.3,.1,.9),'rightWrist':PosePoint(.8,.7,.2,.8)};
    for(final mirror in [false,true]){
      for(final preview in [false,true]){
        final result=transformReference(source,x:0,y:0,scale:1,angle:0,
          mirror:mirror,previewMirror:preview);
        final key=mirror!=preview?'rightWrist':'leftWrist';
        expect(result[key]!.x,closeTo(mirror ? .8 : .2,1e-9));
        expect(result[key]!.y,.3);
        expect(result[key]!.confidence,.9);
        expect(result[key]!.z,.1);
      }
    }
  });
  test('partial observed elbow survives absent core and missing knees',(){
    const p={'leftShoulder':PosePoint(.1,.2,0,1),
      'leftElbow':PosePoint(.3,.2,0,1),'leftWrist':PosePoint(.3,.5,0,.8)};
    expect(observedAngle(p,'leftShoulder','leftElbow','leftWrist'),closeTo(90,1e-8));
    expect(jointDetail(p,{}),contains('reference 3/12 · live 0/12'));
    expect(jointDetail(p,{}),contains('L elbow 90°/— · knee —/—'));
    final invalid=Map<String,PosePoint>.of(p)..['leftWrist']=const PosePoint(.3,.5,0,double.nan);
    expect(observedAngle(invalid,'leftShoulder','leftElbow','leftWrist'),isNull);
    expect(observedAngle(p,'leftShoulder','leftElbow','leftWrist',aspect:0),isNull);
  });
  test('2D angles account for image aspect and reject collapsed segments',(){
    const p={'a':PosePoint(.2,.1,0,1),'b':PosePoint(.1,.1,0,1),'c':PosePoint(.2,.2,0,1)};
    expect(observedAngle(p,'a','b','c',aspect:2),closeTo(26.565051,1e-5));
    expect(observedAngle(p,'b','b','c'),isNull);
  });
  test('shared observations retain distinct reference and live image aspects',(){
    const p={'leftShoulder':PosePoint(.2,.1,0,1),
      'leftElbow':PosePoint(.1,.1,0,1),'leftWrist':PosePoint(.2,.2,0,1)};
    // Both roles may reuse one immutable landmark map, but their aspect is
    // owned by their image rather than inferred from object identity.
    expect(jointDetail(p,p,referenceAspect:2,liveAspect:1),
      contains('L elbow 27°/45° · knee —/—'));
    expect(jointDetail(p,p,referenceAspect:1,liveAspect:2),
      contains('L elbow 45°/27° · knee —/—'));
  });
  test('finite extreme aspects cannot create non-finite displayed angles',(){
    const p={'a':PosePoint(.2,.1,0,1),'b':PosePoint(.1,.1,0,1),'c':PosePoint(.2,.2,0,1)};
    expect(observedAngle(p,'a','b','c',aspect:1e308),closeTo(0,1e-8));
    expect(observedAngle(p,'a','b','c',aspect:double.infinity),isNull);
    const opposite={'a':PosePoint(-.05,.5,0,1),'b':PosePoint(1.05,.5,0,1),'c':PosePoint(.5,.6,0,1)};
    expect(observedAngle(opposite,'a','b','c',aspect:1.7e308),isNull);
  });
}

