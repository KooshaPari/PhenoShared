import 'dart:math';
import 'anchor_safety.dart';

/// Viewport-normalized mesh. Control points must be observed anatomical pairs.
/// Boundary vertices are fixed; no missing joint is inferred by interpolation.
class ArticulatedMesh {
  ArticulatedMesh(this.source, this.destination, this.triangles,
      this.maximumShift, this.canonicalError, this.residualError);
  final List<Point<double>> source, destination;
  final List<List<int>> triangles;
  final double maximumShift, canonicalError, residualError;
}

ArticulatedMesh? buildArticulatedMesh(Map<String, Point<double>> anchors,
    Map<String, Point<double>> adapted, {required Map<String, Point<double>> observedLive, double viewportAspect=1, int columns=6, int rows=8}) {
  if (!viewportAspect.isFinite || viewportAspect<=0 ||
      columns<2 || rows<2 || columns>12 || rows>16 ||
      !qualifyAnchors(anchors, adapted).accepted) return null;
  // A mesh may only follow anatomy with enough actual limb observations.
  if (anchors.length<8 || !anchors.keys.every(observedLive.containsKey) ||
      observedLive.values.any((p)=>!p.x.isFinite || !p.y.isFinite || p.x<0 || p.x>1 || p.y<0 || p.y>1) || anchors.values.any((p)=>
      p.x<0 || p.x>1 || p.y<0 || p.y>1)) return null;
  // Normalized x/y coordinates have unequal physical units in a portrait
  // viewport. Check bone direction and area in diagonal-normalized pixels too.
  final diagonal=sqrt(viewportAspect*viewportAspect+1);
  final metricX=viewportAspect/diagonal,metricY=1/diagonal;
  Map<String,Point<double>> physical(Map<String,Point<double>> points)=>
      {for(final e in points.entries)e.key:Point(e.value.x*metricX,e.value.y*metricY)};
  if(!qualifyAnchors(physical(anchors),physical(adapted)).accepted)return null;
  final source=<Point<double>>[], destination=<Point<double>>[];
  for(var y=0;y<=rows;y++) {
    for(var x=0;x<=columns;x++) {
      final p=Point(x/columns,y/rows); source.add(p);
      var dx=0.0,dy=0.0,weight=0.0;
      for(final entry in anchors.entries) {
        final d=p.distanceTo(entry.value);
        // Compact support prevents far-away body parts pulling the background.
        final support=max(0.0,1-d/.28);
        final w=support*support;
        final q=adapted[entry.key]!;
        dx+=(q.x-entry.value.x)*w;dy+=(q.y-entry.value.y)*w;weight+=w;
      }
      final taper=min(1.0,min(min(p.x,1-p.x),min(p.y,1-p.y))/.12);
      if(weight>0){dx=dx/weight*taper;dy=dy/weight*taper;}
      final q=Point(p.x+dx,p.y+dy);
      if(!q.x.isFinite || !q.y.isFinite || p.distanceTo(q)>.065) return null;
      destination.add(q);
    }
  }
  final triangles=<List<int>>[];
  for(var y=0;y<rows;y++) {
    for(var x=0;x<columns;x++) {
      final a=y*(columns+1)+x,b=a+1,c=a+columns+1,d=c+1;
      triangles.addAll([[a,b,c],[b,d,c]]);
    }
  }
  if(!qualifyMesh(source,destination,triangles))return null;
  // Report display motion separately; canonical score is never recomputed.
  var canonical=0.0,residual=0.0;
  for(final entry in anchors.entries){
    canonical+=entry.value.distanceTo(observedLive[entry.key]!);
  }
  // Display residual to actual observed live joints remains separate from the
  // canonical BODY score. Both distances use normalized viewport coordinates.
  for(final entry in anchors.entries){
    final p=entry.value;final gx=(p.x*columns).floor().clamp(0,columns-1).toInt();
    final gy=(p.y*rows).floor().clamp(0,rows-1).toInt();
    final u=p.x*columns-gx,v=p.y*rows-gy;
    final a=gy*(columns+1)+gx,b=a+1,c=a+columns+1,d=c+1;
    final ids=u+v<=1?[a,b,c]:[b,d,c];
    final weights=u+v<=1?[1-u-v,u,v]:[1-v,u+v-1,1-u];
    var px=0.0,py=0.0;
    for(var i=0;i<3;i++){px+=destination[ids[i]].x*weights[i];py+=destination[ids[i]].y*weights[i];}
    residual+=Point(px,py).distanceTo(observedLive[entry.key]!);
  }
  final maximum=List.generate(source.length,(i)=>source[i].distanceTo(destination[i])).reduce(max);
  if(maximum<.001)return null; // No visible adjustment: keep the cheaper rigid path.
  return ArticulatedMesh(source,destination,triangles,maximum,
      canonical/anchors.length,residual/anchors.length);
}

bool qualifyMesh(List<Point<double>> source,List<Point<double>> destination,
    List<List<int>> triangles) {
  if(source.length!=destination.length || triangles.isEmpty)return false;
  double area(List<Point<double>> p,List<int> t){
    final a=p[t[0]],b=p[t[1]],c=p[t[2]];
    return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  }
  if(source.any((p)=>!p.x.isFinite || !p.y.isFinite) ||
      destination.any((p)=>!p.x.isFinite || !p.y.isFinite))return false;
  for(final t in triangles){
    if(t.length!=3 || t.any((i)=>i<0 || i>=source.length))return false;
    final a=area(source,t),b=area(destination,t);
    if(!a.isFinite || !b.isFinite || a.abs()<1e-8)return false;
    final ratio=b/a;
    if(ratio<.65 || ratio>1.45)return false;
  }
  return true;
}

