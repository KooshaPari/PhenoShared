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
  final d=sqrt(ux*ux+uy*uy)*sqrt(vx*vx+vy*vy);
  return d>1e-12?acos(((ux*vx+uy*vy)/d).clamp(-1,1))*180/pi:null;
}

// Raw partial observations are separate from temporally qualified BODY scores.
// These are projected 2D angles, never a claim about physical support or posture.
String jointDetail(Map<String,PosePoint> reference,Map<String,PosePoint> live,{double referenceAspect=1,double liveAspect=1}){
  int count(Map<String,PosePoint> p)=>anatomyJoints.where((k)=>observedJoint(p[k])).length;
  String value(double? v)=>v==null?'—':'${v.round()}°';
  final rows=<String>[];
  for(final side in ['left','right']){
    final elbow=[ '${side}Shoulder','${side}Elbow','${side}Wrist'];
    final knee=['${side}Hip','${side}Knee','${side}Ankle'];
    double? angle(Map<String,PosePoint> p,List<String> keys)=>observedAngle(p,keys[0],keys[1],keys[2],aspect:identical(p,reference)?referenceAspect:liveAspect);
    rows.add('${side=='left'?'L':'R'} elbow ${value(angle(reference,elbow))}/${value(angle(live,elbow))} · knee ${value(angle(reference,knee))}/${value(angle(live,knee))}');
  }
  return 'Observed joints · reference ${count(reference)}/12 · live ${count(live)}/12\n'
    '2D angles reference/live · — unobserved\n${rows.join('\n')}';
}
