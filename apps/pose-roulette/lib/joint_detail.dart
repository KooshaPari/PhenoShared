import 'dart:math';
import 'domain.dart';

const anatomyJoints=['leftShoulder','rightShoulder','leftElbow','rightElbow',
  'leftWrist','rightWrist','leftHip','rightHip','leftKnee','rightKnee','leftAnkle','rightAnkle'];
bool observedJoint(PosePoint? p)=>p!=null&&p.x.isFinite&&p.y.isFinite&&p.z.isFinite&&
  p.x>=-.05&&p.x<=1.05&&p.y>=-.05&&p.y<=1.05&&
  p.confidence.isFinite&&p.confidence>=.4&&p.confidence<=1;

double? observedAngle(Map<String,PosePoint> points,String a,String b,String c,{double aspect=1}){
  if(!aspect.isFinite||aspect<=0)return null;
  final x=points[a],y=points[b],z=points[c];
  if(!observedJoint(x)||!observedJoint(y)||!observedJoint(z))return null;
  final first=x!,center=y!,last=z!;
  final ux=(first.x-center.x)*aspect,uy=first.y-center.y,
    vx=(last.x-center.x)*aspect,vy=last.y-center.y;
  // Normalize each vector before squaring or taking its dot product. Finite
  // image dimensions can otherwise overflow the intermediate squared lengths.
  if(!ux.isFinite||!uy.isFinite||!vx.isFinite||!vy.isFinite)return null;
  final us=max(ux.abs(),uy.abs()),vs=max(vx.abs(),vy.abs());
  if(us==0||vs==0)return null;
  final un=sqrt(pow(ux/us,2)+pow(uy/us,2)),vn=sqrt(pow(vx/vs,2)+pow(vy/vs,2));
  if(us*vs*un*vn<=1e-12)return null;
  final cosine=(ux/us/un)*(vx/vs/vn)+(uy/us/un)*(vy/vs/vn);
  if(!cosine.isFinite)return null;
  final degrees=acos(cosine.clamp(-1.0,1.0))*180/pi;
  return degrees.isFinite?degrees:null;
}

// Raw partial observations are separate from temporally qualified BODY scores.
// These are projected 2D angles, never a claim about physical support or posture.
String jointDetail(Map<String,PosePoint> reference,Map<String,PosePoint> live,{double referenceAspect=1,double liveAspect=1}){
  int count(Map<String,PosePoint> p)=>anatomyJoints.where((k)=>observedJoint(p[k])).length;
  String value(double? v)=>v==null||!v.isFinite?'—':'${v.round()}°';
  final rows=<String>[];
  for(final side in ['left','right']){
    final elbow=[ '${side}Shoulder','${side}Elbow','${side}Wrist'];
    final knee=['${side}Hip','${side}Knee','${side}Ankle'];
    double? angle(Map<String,PosePoint> p,List<String> keys,double aspect)=>observedAngle(p,keys[0],keys[1],keys[2],aspect:aspect);
    rows.add('${side=='left'?'L':'R'} elbow ${value(angle(reference,elbow,referenceAspect))}/${value(angle(live,elbow,liveAspect))} · knee ${value(angle(reference,knee,referenceAspect))}/${value(angle(live,knee,liveAspect))}');
  }
  return 'Observed joints · reference ${count(reference)}/12 · live ${count(live)}/12\n'
    '2D angles reference/live · — unobserved\n${rows.join('\n')}';
}

