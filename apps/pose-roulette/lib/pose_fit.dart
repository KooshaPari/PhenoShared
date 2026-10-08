import 'dart:math';
import 'domain.dart';
import 'anchor_safety.dart';

class AdaptiveWarpPoint {
  const AdaptiveWarpPoint(this.dx,this.dy,this.weight);
  final double dx,dy,weight;
}
class FitResult {
  const FitResult({required this.score,required this.shape,required this.framing,
    required this.hint,required this.perJoint,required this.visible,required this.total,
    this.adaptiveX=1,this.adaptivePressure=0,this.canonicalSpread=100,this.warp=const {}});
  final int score,shape,framing,visible,total,adaptivePressure,canonicalSpread;
  final double adaptiveX;
  final String hint;
  final Map<String,double> perJoint;
  final Map<String,AdaptiveWarpPoint> warp;
}

const fitBones=<List<String>>[
  ['leftShoulder','rightShoulder'],['leftShoulder','leftElbow'],['leftElbow','leftWrist'],
  ['rightShoulder','rightElbow'],['rightElbow','rightWrist'],['leftShoulder','leftHip'],
  ['rightShoulder','rightHip'],['leftHip','rightHip'],['leftHip','leftKnee'],['leftKnee','leftAnkle'],
  ['rightHip','rightKnee'],['rightKnee','rightAnkle']
];

const _important=<String>[
  'nose','leftShoulder','rightShoulder','leftElbow','rightElbow','leftWrist','rightWrist',
  'leftHip','rightHip','leftKnee','rightKnee','leftAnkle','rightAnkle'
];

String _friendly(String key)=>key.replaceAllMapped(RegExp(r'([A-Z])'),(m)=>' ${m.group(1)!.toLowerCase()}');

Map<String,PosePoint> transformReference(Map<String,PosePoint> source,{
  required double x,required double y,required double scale,required double angle,required bool mirror,bool previewMirror=false,
  double? sourceWidth,double? sourceHeight,double? viewportWidth,double? viewportHeight,
}) {
  final out=<String,PosePoint>{},cs=cos(angle),sn=sin(angle);
  final hasGeometry=[sourceWidth,sourceHeight,viewportWidth,viewportHeight].any((v)=>v!=null);
  if(hasGeometry&&[sourceWidth,sourceHeight,viewportWidth,viewportHeight].any(
      (v)=>v==null||!v.isFinite||v<=0))return out;
  if(![x,y,scale,angle].every((v)=>v.isFinite)||scale<=0)return out;
  final fit=hasGeometry?min(viewportWidth!/sourceWidth!,viewportHeight!/sourceHeight!):1.0;
  for(final e in source.entries){
    if(![e.value.x,e.value.y,e.value.z,e.value.confidence].every((v)=>v.isFinite))continue;
    var px=e.value.x-.5,py=e.value.y-.5;
    if(hasGeometry){px*=sourceWidth!*fit;py*=sourceHeight!*fit;}
    if(mirror)px=-px;
    px*=scale;py*=scale;
    final rx=px*cs-py*sn,ry=px*sn+py*cs;
    // A requested reflection changes anatomical side. A front preview
    // reflection changes display coordinates only; live identities stay physical.
    final key=mirror!=previewMirror
      ? e.key.startsWith('left')?'right${e.key.substring(4)}'
        :e.key.startsWith('right')?'left${e.key.substring(5)}':e.key
      :e.key;
    out[key]=PosePoint(.5+x+rx/(hasGeometry?viewportWidth!:1),
      .5+y+ry/(hasGeometry?viewportHeight!:1),e.value.z,e.value.confidence);
  }
  return out;
}

PosePoint? _center(Map<String,PosePoint> p,String a,String b){
  final x=p[a],y=p[b];if(x==null||y==null||x.confidence<.35||y.confidence<.35)return null;
  return PosePoint((x.x+y.x)/2,(x.y+y.y)/2,(x.z+y.z)/2,min(x.confidence,y.confidence));
}
double _dist(PosePoint a,PosePoint b)=>sqrt(pow(a.x-b.x,2)+pow(a.y-b.y,2));
double _clamp01(double x)=>x.clamp(0.0,1.0);
Map<String,PosePoint>? _local(Map<String,PosePoint> p){
  final hip=_center(p,'leftHip','rightHip'),shoulder=_center(p,'leftShoulder','rightShoulder');
  if(hip==null||shoulder==null)return null;
  final torso=max(.04,_dist(hip,shoulder));
  return {for(final e in p.entries) if(e.value.confidence>.35)
    e.key:PosePoint((e.value.x-hip.x)/torso,(e.value.y-hip.y)/torso,e.value.z/torso,e.value.confidence)};
}
RectStats? _stats(Map<String,PosePoint> p){
  final v=p.values.where((q)=>q.confidence>.35).toList();if(v.length<4)return null;
  final minX=v.map((e)=>e.x).reduce(min),maxX=v.map((e)=>e.x).reduce(max),
    minY=v.map((e)=>e.y).reduce(min),maxY=v.map((e)=>e.y).reduce(max);
  return RectStats((minX+maxX)/2,(minY+maxY)/2,max(.01,maxX-minX),max(.01,maxY-minY));
}
class RectStats{const RectStats(this.cx,this.cy,this.w,this.h);final double cx,cy,w,h;}

FitResult comparePoses(Map<String,PosePoint> target,Map<String,PosePoint> live){
  bool valid(PosePoint p)=>p.x.isFinite&&p.y.isFinite&&p.z.isFinite&&
      p.confidence.isFinite&&p.confidence>=0&&p.confidence<=1;
  target={for(final e in target.entries)if(valid(e.value))e.key:e.value};
  live={for(final e in live.entries)if(valid(e.value))e.key:e.value};
  final a=_local(target),b=_local(live),sa=_stats(target),sb=_stats(live);
  if(a==null||b==null||sa==null||sb==null)return const FitResult(
    score:0,shape:0,framing:0,hint:'Step fully into frame — shoulders and hips are needed.',perJoint:{},visible:0,total:13);
  var weighted=0.0,weights=0.0;final per=<String,double>{};
  String worst='';double worstErr=-1;
  for(final key in _important){
    final x=a[key],y=b[key];if(x==null||y==null)continue;
    final confidence=min(target[key]!.confidence,live[key]!.confidence);
    if(confidence<.4)continue;
    final err=sqrt(pow(x.x-y.x,2)+pow(x.y-y.y,2))*.72 + (x.z-y.z).abs()*.10;
    final jointScore=_clamp01(1-err/1.15);
    per[key]=jointScore;
    final weight=(key.contains('Shoulder')||key.contains('Hip'))?1.3:1.0;
    weighted+=jointScore*confidence*weight;weights+=confidence*weight;
    if(err>worstErr){worstErr=err;worst=key;}
  }
  final visible=per.length;
  if(visible<6)return FitResult(score:0,shape:0,framing:0,
    hint:'Show more of your body — at least shoulders, hips and limbs.',perJoint:per,visible:visible,total:_important.length);
  final shape=(100*(weighted/max(weights,.001))).round().clamp(0,100);
  final centerError=sqrt(pow(sa.cx-sb.cx,2)+pow(sa.cy-sb.cy,2));
  final sizeRatio=((sb.h/sa.h)-1).abs();
  final framing=(100*_clamp01(1-centerError/0.28-sizeRatio/0.75)).round().clamp(0,100);
  final score=(shape*.78+framing*.22).round().clamp(0,100);

  // Bounded adaptive display guide. This never changes score/shape/framing.
  // It only lets the rendered silhouette move part-way toward a same-family
  // live pose while keeping the canonical pose as the source of truth.
  double span(Map<String,PosePoint> p,String a,String b){
    final x=p[a],y=p[b];if(x==null||y==null)return double.nan;
    return (x.x-y.x).abs();
  }
  final tArm=span(a,'leftWrist','rightWrist'),lArm=span(b,'leftWrist','rightWrist');
  final tStance=span(a,'leftAnkle','rightAnkle'),lStance=span(b,'leftAnkle','rightAnkle');
  final logs=<double>[];
  if(tArm.isFinite&&lArm.isFinite&&tArm>.001&&lArm>.001)logs.add(log(lArm/tArm));
  if(tStance.isFinite&&lStance.isFinite&&tStance>.001&&lStance>.001)logs.add(log(lStance/tStance));
  var adaptiveX=1.0,adaptivePressure=0,canonicalSpread=100;
  final warp=<String,AdaptiveWarpPoint>{};
  if(logs.isNotEmpty){
    final raw=logs.reduce((x,y)=>x+y)/logs.length;
    canonicalSpread=(100*exp(-2*raw.abs())).round().clamp(0,100);
    if(shape>=42&&framing>=35&&raw.abs()<=.34){
      final bounded=(raw*.58).clamp(-.095,.095);
      adaptiveX=exp(bounded);
      adaptivePressure=(100*(bounded.abs()/.095).clamp(0.0,1.0)).round();
    }
  }

  // Per-joint bounded warp for the *displayed guide only*. The canonical
  // reference and score remain unchanged. This lets the silhouette register
  // against a near pose before coaching the residual difference.
  if(shape>=65&&framing>=35&&visible>=8&&
      (logs.isEmpty||logs.every((value)=>value.abs()<=.34))){
    const maxJointShift=.085;
    for(final key in _important){
      final t=target[key],l=live[key];
      if(t==null||l==null)continue;
      final conf=min(t.confidence,l.confidence);
      if(conf<.48)continue;
      final dx=(l.x-t.x).clamp(-maxJointShift,maxJointShift);
      final dy=(l.y-t.y).clamp(-maxJointShift,maxJointShift);
      final mag=sqrt(dx*dx+dy*dy);
      // Do not let a large mismatch drag the guide all the way to the user.
      final gain=(1-(mag/maxJointShift)*.35).clamp(.42,.72);
      warp[key]=AdaptiveWarpPoint(dx*gain,dy*gain,conf);
    }
    final source=<String,Point<double>>{}, adapted=<String,Point<double>>{};
    for(final entry in warp.entries){
      final p=target[entry.key]!, w=entry.value;
      source[entry.key]=Point(p.x,p.y);
      adapted[entry.key]=Point(p.x+w.dx,p.y+w.dy);
    }
    // These are anatomical proposals only. The active renderer additionally
    // qualifies every interpolated triangle before displaying a mesh.
    if(!qualifyAnchors(source,adapted).accepted)warp.clear();
  }

  String hint='Hold it — you are lined up.';
  final dx=sa.cx-sb.cx,dy=sa.cy-sb.cy,ratio=sb.h/sa.h;
  if(dx.abs()>.055) hint=dx>0?'Move right →':'← Move left';
  else if(dy.abs()>.065) hint=dy>0?'Move down a little ↓':'Move up a little ↑';
  else if(ratio<.82) hint='Step closer';
  else if(ratio>1.20) hint='Step back';
  else if(worst.isNotEmpty&&worstErr>.22){
    final t=target[worst]!,l=live[worst]!;
    final ddx=t.x-l.x,ddy=t.y-l.y;
    final part=_friendly(worst);
    if(ddx.abs()>ddy.abs())hint=ddx>0?'Move your $part right →':'Move your $part left ←';
    else hint=ddy>0?'Lower your $part ↓':'Raise your $part ↑';
  } else if(score<85) hint='Fine-tune the outline';
  return FitResult(score:score,shape:shape,framing:framing,hint:hint,perJoint:per,visible:visible,total:_important.length,
    adaptiveX:adaptiveX,adaptivePressure:adaptivePressure,canonicalSpread:canonicalSpread,warp:warp);
}


