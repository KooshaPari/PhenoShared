import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/domain.dart';
import 'package:pose_roulette/joint_detail.dart';
import 'package:pose_roulette/reference_pose_support.dart';
import 'package:pose_roulette/preparation_job.dart';

void main(){
  test('dense zero-confidence landmarks still require accurate body refinement',(){
    final points={for(final key in anatomyJoints)key:const PosePoint(.5,.5,0,0),
      for(var i=0;i<21;i++)'face-$i':const PosePoint(.5,.5,0,1)};
    expect(points.length,33);
    expect(referencePoseSupport(points),0);
    expect(reusableReferencePose(points),false);
  });
  test('only sufficiently supported finite in-frame body joints justify reuse',(){
    final points={for(final key in anatomyJoints.take(10))key:const PosePoint(.5,.5,0,.9)};
    expect(referencePoseSupport(points),10);
    expect(reusableReferencePose(points),true);
    points[anatomyJoints.first]=const PosePoint(.5,.5,0,.55);
    expect(referencePoseSupport(points),9);
    expect(reusableReferencePose(points),false);
    for(final invalid in [const PosePoint(-.01,.5,0,1),
      const PosePoint(1.01,.5,0,1),const PosePoint(.5,-.01,0,1),
      const PosePoint(.5,1.01,0,1),const PosePoint(1.5,.5,0,1),
      const PosePoint(.5,.5,double.nan,1),const PosePoint(.5,.5,0,double.infinity)]){
      points[anatomyJoints.first]=invalid;
      expect(referencePoseSupport(points),9);
      expect(reusableReferencePose(points),false);
    }
  });
  test('facial support cannot stop body rotation rescue',(){
    final points={for(var i=0;i<12;i++)'face-$i':const PosePoint(.5,.5,0,1),
      'leftShoulder':const PosePoint(.2,.3,0,1),
      'rightShoulder':const PosePoint(.8,.3,0,1)};
    expect(referencePoseSupport(points),2);
    expect(reusableReferencePose(points),false);
  });
  test('less-supported accurate result cannot discard observed fast joints',(){
    final current={for(final key in anatomyJoints.take(9))key:const PosePoint(.5,.5,0,.9)};
    final worse={for(final key in anatomyJoints)key:const PosePoint(.5,.5,0,.1)};
    expect(isReferencePoseUpgrade(current,worse),false);
    expect(isReferencePoseUpgrade(current,{}),false);
    final better=Map<String,PosePoint>.of(current)..[anatomyJoints[9]]=const PosePoint(.5,.5,0,.9);
    expect(isReferencePoseUpgrade(current,better),true);
    expect(isReferencePoseUpgrade(current,Map.of(current)),true);
  });
  test('cached old reused lane recovers once but real failed attempt does not loop',(){
    PreparationJob attempt(String outcome)=>PreparationJob(jobId:'quality',generation:0,
      sourceRevision:'reference.png',startedAt:0,deadline:20000)
      ..startLane('quality-pose',0)..finishLane('quality-pose',outcome,1)..finish('ready',1);
    final prep=PosePreparation(ready:true,quality:'native-quality',
      landmarks:{for(final key in anatomyJoints)key:const PosePoint(.5,.5,0,.1)},
      job:attempt('reused'));
    expect(needsReferencePoseRecovery(prep),true);
    for(final outcome in ['completed','failed','timed-out']){
      prep.job=attempt(outcome);
      final restored=PosePreparation.fromJson(prep.json());
      expect(needsReferencePoseRecovery(restored),false);
    }
    prep.job=attempt('reused');prep.quality='manual';
    expect(needsReferencePoseRecovery(prep),false);
  });
  test('candidate selection favors observed body over facial landmark count',(){
    final faceHeavy={for(var i=0;i<12;i++)'face-$i':const PosePoint(.5,.5,0,1),
      'leftShoulder':const PosePoint(.5,.5,0,1)};
    final body={for(final key in anatomyJoints.take(4))key:const PosePoint(.5,.5,0,.9)};
    expect(identical(bestReferencePose([faceHeavy,body]),body),true);
    expect(bestReferencePose([]),isEmpty);
  });
}
