import 'dart:math';
import 'domain.dart';

class PoseSemanticProfile {
  const PoseSemanticProfile({
    required this.family,
    required this.description,
    required this.metrics,
    required this.freedom,
    required this.criticalJoints,
    this.source='deterministic-v2',
    this.observed=const {}, this.inferred=const {}, this.unknown=const [],
    this.confidence=const {},
  });
  final String family,description,source;
  final Map<String,double?> metrics;
  final Map<String,double> freedom;
  final List<String> criticalJoints;
  final Map<String,String> observed,inferred;
  final List<String> unknown;
  final Map<String,double> confidence;
  Map<String,dynamic> json()=>{
    'family':family,'description':description,'source':source,
    'metrics':{for(final e in metrics.entries)e.key:
      e.value!=null&&e.value!.isFinite?e.value:null},
    'freedom':freedom,'criticalJoints':criticalJoints,
    'observed':observed,'inferred':inferred,'unknown':unknown,
    'confidence':confidence,
  };
}

PoseSemanticProfile describePose(Map<String,PosePoint> p){
  PosePoint? q(String k){
    final v=p[k];
    return v!=null&&v.x.isFinite&&v.y.isFinite&&v.z.isFinite&&
      v.x>=-.5&&v.x<=1.5&&v.y>=-.5&&v.y<=1.5&&
      v.confidence.isFinite&&v.confidence>=.4&&v.confidence<=1?v:null;
  }
  PosePoint? mid(String a,String b){
    final x=q(a),y=q(b);if(x==null||y==null||x.confidence<.35||y.confidence<.35)return null;
    return PosePoint((x.x+y.x)/2,(x.y+y.y)/2,(x.z+y.z)/2,min(x.confidence,y.confidence));
  }
  double? dist(PosePoint? a,PosePoint? b)=>a==null||b==null?null:sqrt(pow(a.x-b.x,2)+pow(a.y-b.y,2));
  double? angle(String a,String b,String c){
    final x=q(a),y=q(b),z=q(c);if(x==null||y==null||z==null)return null;
    final ux=x.x-y.x,uy=x.y-y.y,vx=z.x-y.x,vy=z.y-y.y,d=sqrt(ux*ux+uy*uy)*sqrt(vx*vx+vy*vy);
    if(!d.isFinite||d<1e-12)return null;return acos(((ux*vx+uy*vy)/d).clamp(-1,1))*180/pi;
  }
  final sh=mid('leftShoulder','rightShoulder'),hip=mid('leftHip','rightHip');
  final sw=dist(q('leftShoulder'),q('rightShoulder')),hw=dist(q('leftHip'),q('rightHip')),torso=dist(sh,hip);
  final tilt=sh==null||hip==null||torso==null||torso<.001?null:
    atan2(sh.x-hip.x,hip.y-sh.y)*180/pi;
  // Span is anatomical lateral spread, not screen-X spread. Otherwise a
  // quarter-turn changes wide arms into "compact" despite identical geometry.
  double? lateralDelta(PosePoint? a,PosePoint? b){
    if(a==null||b==null||sh==null||hip==null||torso==null||torso<.001)return null;
    final lateralX=(hip.y-sh.y)/torso,lateralY=(sh.x-hip.x)/torso;
    return (a.x-b.x)*lateralX+(a.y-b.y)*lateralY;
  }
  final lw=q('leftWrist'),rw=q('rightWrist'),la=q('leftAnkle'),ra=q('rightAnkle');
  final armDelta=lateralDelta(lw,rw),stanceDelta=lateralDelta(la,ra);
  final armSpan=(armDelta==null||sw==null||sw<.001)?null:armDelta.abs()/sw;
  final stance=(stanceDelta==null||hw==null||hw<.001)?null:stanceDelta.abs()/hw;
  final nose=q('nose'),le=q('leftElbow'),re=q('rightElbow');
  final wristsNearHead=nose!=null&&lw!=null&&rw!=null&&torso!=null&&torso>.001
      ? (dist(lw,nose)!<torso*.95&&dist(rw,nose)!<torso*.95) : false;
  final elbowDelta=lateralDelta(le,re);
  final elbowsWide=elbowDelta!=null&&sw!=null&&sw>.001?elbowDelta.abs()>sw*1.35:false;
  final handsByHead=wristsNearHead&&elbowsWide;
  final legEvidence=la!=null&&ra!=null&&q('leftKnee')!=null&&q('rightKnee')!=null&&
    q('leftHip')!=null&&q('rightHip')!=null;
  final hipDelta=lateralDelta(q('leftHip'),q('rightHip'));
  final crossed=legEvidence&&stanceDelta!=null&&hipDelta!=null
      ? stanceDelta*hipDelta<0 : false;
  // A rotated image measures screen orientation, never gravity or support.
  const posture='unknown-posture';
  final arms=handsByHead?'hands-near-head / elbows-open':armSpan==null?'uncertain-arms':armSpan<1.25?'compact':'spread';
  final legs=!legEvidence||stance==null?'uncertain-legs':crossed?'crossed-in-image':stance>2.1?'wide':stance<.8?'narrow':'neutral';
  final critical=<String>[
    for(final key in ['leftShoulder','rightShoulder','leftHip','rightHip'])
      if(q(key)!=null)key,
  ];
  if(handsByHead)critical.addAll(['leftElbow','rightElbow','leftWrist','rightWrist']);
  else if((armSpan??0)>1.2)critical.addAll(['leftWrist','rightWrist']);
  if(legEvidence&&(crossed||(stance??0)>.9))critical.addAll(['leftKnee','rightKnee','leftAnkle','rightAnkle']);
  return PoseSemanticProfile(
    family:'$posture|$arms|$legs',
    description:'Physical posture unknown; screen orientation ${tilt==null?'unknown':'${tilt.round()}°'}; $arms; $legs legs',
    observed:{
      if(tilt!=null)'screenOrientationDeg':'${tilt.round()}',
      'armConfiguration':arms,'legConfiguration':legs,
      'wrists':lw!=null&&rw!=null?'measured':'occluded-or-unreliable',
      'knees':q('leftKnee')!=null&&q('rightKnee')!=null?'measured':'occluded-or-unreliable',
    },
    unknown:['physicalSupport','physicalPosture',if(tilt==null)'screenOrientation',
      if(armSpan==null)'armConfiguration',if(!legEvidence)'legConfiguration'],
    confidence:{for(final e in p.entries)if(q(e.key)!=null)e.key:e.value.confidence},
    criticalJoints:critical,
    metrics:{
      'torsoTilt':tilt,'armSpan':armSpan,'stance':stance,
      'leftElbow':angle('leftShoulder','leftElbow','leftWrist'),
      'rightElbow':angle('rightShoulder','rightElbow','rightWrist'),
      'leftKnee':angle('leftHip','leftKnee','leftAnkle'),
      'rightKnee':angle('rightHip','rightKnee','rightAnkle'),
    },
    freedom:{
      'rotationDeg':12,
      'adaptiveWidthPct':9.5,
      'torsoTiltDeg':8,
      'elbowDeg':handsByHead?16:12,
      'kneeDeg':12,
      'stancePct':12,
    },
  );
}
