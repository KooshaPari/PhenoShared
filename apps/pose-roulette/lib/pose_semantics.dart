import 'dart:math';
import 'domain.dart';

class PoseSemanticProfile {
  const PoseSemanticProfile({
    required this.family,
    required this.description,
    required this.metrics,
    required this.freedom,
    required this.criticalJoints,
    this.source='deterministic-v1',
  });
  final String family,description,source;
  final Map<String,double?> metrics;
  final Map<String,double> freedom;
  final List<String> criticalJoints;
  Map<String,dynamic> json()=>{
    'family':family,'description':description,'source':source,
    'metrics':metrics,'freedom':freedom,'criticalJoints':criticalJoints,
  };
}

PoseSemanticProfile describePose(Map<String,PosePoint> p){
  PosePoint? q(String k)=>p[k];
  PosePoint? mid(String a,String b){
    final x=q(a),y=q(b);if(x==null||y==null||x.confidence<.35||y.confidence<.35)return null;
    return PosePoint((x.x+y.x)/2,(x.y+y.y)/2,(x.z+y.z)/2,min(x.confidence,y.confidence));
  }
  double? dist(PosePoint? a,PosePoint? b)=>a==null||b==null?null:sqrt(pow(a.x-b.x,2)+pow(a.y-b.y,2));
  double? angle(String a,String b,String c){
    final x=q(a),y=q(b),z=q(c);if(x==null||y==null||z==null)return null;
    final ux=x.x-y.x,uy=x.y-y.y,vx=z.x-y.x,vy=z.y-y.y,d=sqrt(ux*ux+uy*uy)*sqrt(vx*vx+vy*vy);
    if(d==0)return null;return acos(((ux*vx+uy*vy)/d).clamp(-1,1))*180/pi;
  }
  final sh=mid('leftShoulder','rightShoulder'),hip=mid('leftHip','rightHip');
  final sw=dist(q('leftShoulder'),q('rightShoulder')),hw=dist(q('leftHip'),q('rightHip')),torso=dist(sh,hip);
  final tilt=sh==null||hip==null?0.0:atan2(sh.x-hip.x,hip.y-sh.y)*180/pi;
  final bodyAxis=tilt.abs();
  final lw=q('leftWrist'),rw=q('rightWrist'),la=q('leftAnkle'),ra=q('rightAnkle');
  final armSpan=(lw==null||rw==null||sw==null||sw<.001)?null:(lw.x-rw.x).abs()/sw;
  final stance=(la==null||ra==null||hw==null||hw<.001)?null:(la.x-ra.x).abs()/hw;
  final nose=q('nose'),le=q('leftElbow'),re=q('rightElbow');
  final wristsNearHead=nose!=null&&lw!=null&&rw!=null&&torso!=null&&torso>.001
      ? (dist(lw,nose)!<torso*.95&&dist(rw,nose)!<torso*.95) : false;
  final elbowsWide=le!=null&&re!=null&&sw!=null&&sw>.001?(le.x-re.x).abs()>sw*1.35:false;
  final handsByHead=wristsNearHead&&elbowsWide;
  final crossed=la!=null&&ra!=null&&q('leftHip')!=null&&q('rightHip')!=null
      ? ((la.x-ra.x)*(q('leftHip')!.x-q('rightHip')!.x)<0) : false;
  final posture=bodyAxis>48?'reclining':bodyAxis>24?'leaning':'upright';
  final arms=handsByHead?'hands-near-head / elbows-open':(armSpan??0)<1.25?'compact':'spread';
  final legs=crossed?'crossed':(stance??0)>2.1?'wide':(stance??1)<.8?'narrow':'neutral';
  final critical=<String>['leftShoulder','rightShoulder','leftHip','rightHip'];
  if(handsByHead)critical.addAll(['leftElbow','rightElbow','leftWrist','rightWrist']);
  else if((armSpan??0)>1.2)critical.addAll(['leftWrist','rightWrist']);
  if(crossed||(stance??0)>.9)critical.addAll(['leftKnee','rightKnee','leftAnkle','rightAnkle']);
  return PoseSemanticProfile(
    family:'$posture|$arms|$legs',
    description:'$posture; $arms; $legs legs',
    criticalJoints:critical,
    metrics:{
      'torsoTilt':tilt,'armSpan':armSpan,'stance':stance,
      'leftElbow':angle('leftShoulder','leftElbow','leftWrist'),
      'rightElbow':angle('rightShoulder','rightElbow','rightWrist'),
      'leftKnee':angle('leftHip','leftKnee','leftAnkle'),
      'rightKnee':angle('rightHip','rightKnee','rightAnkle'),
    },
    freedom:{
      'rotationDeg':posture=='reclining'?18:12,
      'adaptiveWidthPct':9.5,
      'torsoTiltDeg':8,
      'elbowDeg':handsByHead?16:12,
      'kneeDeg':12,
      'stancePct':12,
    },
  );
}
