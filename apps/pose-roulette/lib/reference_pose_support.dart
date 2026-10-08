import 'domain.dart';
import 'joint_detail.dart';

// Detectors may emit a dense map for an unsupported body. Facial points and
// low-confidence or out-of-frame limbs cannot justify skipping refinement.
int referencePoseSupport(Map<String,PosePoint> points)=>anatomyJoints.where((key){
  final point=points[key];
  return point!=null&&observedJoint(point)&&
    point.x>=0&&point.x<=1&&point.y>=0&&point.y<=1&&point.confidence>.55;
}).length;

bool reusableReferencePose(Map<String,PosePoint> points)=>referencePoseSupport(points)>=10;

bool isReferencePoseUpgrade(Map<String,PosePoint> current,Map<String,PosePoint> candidate)=>
  candidate.isNotEmpty&&referencePoseSupport(candidate)>=referencePoseSupport(current);

// Recover the specific persisted skip caused by the old dense-map reuse gate.
// An actual accurate attempt (including failure) replaces this lane outcome,
// so a legitimate unsupported image is not automatically retried each launch.
bool needsReferencePoseRecovery(PosePreparation preparation)=>
  preparation.quality=='native-quality'&&!reusableReferencePose(preparation.landmarks)&&
  preparation.job?.lanes['quality-pose']?['outcome']=='reused';

Map<String,PosePoint> bestReferencePose(Iterable<Map<String,PosePoint>> candidates){
  var best=<String,PosePoint>{},support=-1;
  for(final candidate in candidates){
    final observed=referencePoseSupport(candidate);
    if(observed>support){best=candidate;support=observed;}
  }
  return best;
}
