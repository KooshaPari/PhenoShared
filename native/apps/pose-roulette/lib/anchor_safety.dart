import 'dart:math';

/// Qualification of anatomical control points, not a sampled image mesh.
/// A renderer must additionally validate its interpolated mesh before use.
class AnchorSafety {
  const AnchorSafety(this.accepted, this.reason, this.maxDisplacement,
      this.meanSquaredDisplacement);
  final bool accepted;
  final String reason;
  final double maxDisplacement, meanSquaredDisplacement;
}

AnchorSafety qualifyAnchors(Map<String,Point<double>> source,
    Map<String,Point<double>> adapted, {double displacementLimit=.065}) {
  AnchorSafety reject(String reason) => AnchorSafety(false,reason,0,0);
  if (!displacementLimit.isFinite || displacementLimit<=0 || source.isEmpty ||
      source.length!=adapted.length || !source.keys.every(adapted.containsKey)) {
    return reject('invalid-input');
  }
  var maximum=0.0, energy=0.0;
  for (final key in source.keys) {
    final a=source[key]!, b=adapted[key]!;
    if (![a.x,a.y,b.x,b.y].every((v)=>v.isFinite)) return reject('nonfinite');
    final distance=a.distanceTo(b);
    if (!distance.isFinite || distance>displacementLimit) return reject('displacement');
    maximum=max(maximum,distance); energy+=distance*distance;
  }
  double area(Map<String,Point<double>> p,List<String> t) {
    final a=p[t[0]]!,b=p[t[1]]!,c=p[t[2]]!;
    return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  }
  const triangles=[
    ['leftShoulder','rightShoulder','leftHip'],
    ['rightShoulder','rightHip','leftHip'],
  ];
  for (final triangle in triangles) {
    if (!triangle.every(source.containsKey)) return reject('missing-torso');
    final original=area(source,triangle), changed=area(adapted,triangle);
    if (!original.isFinite || !changed.isFinite || original.abs()<.0001) {
      return reject('degenerate-torso');
    }
    final ratio=changed/original;
    if (ratio<=0) return reject('inversion');
    if (ratio<.65 || ratio>1.45) return reject('area-distortion');
  }
  const bones=[
    ['leftShoulder','leftElbow'],['leftElbow','leftWrist'],
    ['rightShoulder','rightElbow'],['rightElbow','rightWrist'],
    ['leftHip','leftKnee'],['leftKnee','leftAnkle'],
    ['rightHip','rightKnee'],['rightKnee','rightAnkle'],
  ];
  for (final bone in bones) {
    if (!bone.every(source.containsKey)) continue;
    final original=source[bone[0]]!.distanceTo(source[bone[1]]!);
    final changed=adapted[bone[0]]!.distanceTo(adapted[bone[1]]!);
    if(!original.isFinite||!changed.isFinite)return reject('nonfinite-bone');
    if (original<.01) return reject('degenerate-bone');
    if (changed/original<.65 || changed/original>1.45) return reject('bone-distortion');
    // Length/area bounds alone admit a sharp elbow or knee-direction change.
    // This is a local guide candidate, so large angular adaptation must fall
    // back to canonical rigid geometry even if the limb length is preserved.
    final a=source[bone[0]]!, b=source[bone[1]]!;
    final c=adapted[bone[0]]!, d=adapted[bone[1]]!;
    final cosine=((b.x-a.x)*(d.x-c.x)+(b.y-a.y)*(d.y-c.y))/(original*changed);
    if(!cosine.isFinite||cosine<cos(pi/6))return reject('bone-direction');
  }
  energy/=source.length;
  if (!energy.isFinite || energy>.002) return reject('adaptation-energy');
  return AnchorSafety(true,'qualified-anchors-only',maximum,energy);
}
