import 'dart:math';
import 'dart:typed_data';

class SilhouetteStats {
  const SilhouetteStats({
    required this.cx,required this.cy,required this.width,required this.height,
    required this.angle,required this.coverage,required this.confidence});
  final double cx,cy,width,height,angle,coverage,confidence;

  double get aspect => height <= 1e-6 ? 0 : width/height;

  static SilhouetteStats? fromConfidence(List<double> alpha,int width,int height,{double threshold=.48,int stride=2}){
    if(width<=1||height<=1||alpha.length<width*height)return null;
    var count=0,total=0,sumX=0.0,sumY=0.0,sumXX=0.0,sumYY=0.0,sumXY=0.0,weight=0.0;
    var minX=width,maxX=-1,minY=height,maxY=-1;
    for(var y=0;y<height;y+=max(1,stride)){
      for(var x=0;x<width;x+=max(1,stride)){
        total++; final a=alpha[y*width+x].clamp(0.0,1.0);
        if(a<threshold)continue;
        count++; weight+=a; sumX+=x*a;sumY+=y*a;
        sumXX+=x*x*a;sumYY+=y*y*a;sumXY+=x*y*a;
        if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
      }
    }
    if(count<max(20,total*.01)||weight<=0||maxX<minX||maxY<minY)return null;
    final mx=sumX/weight,my=sumY/weight;
    final cxx=max(0.0,sumXX/weight-mx*mx),cyy=max(0.0,sumYY/weight-my*my),cxy=sumXY/weight-mx*my;
    final theta=.5*atan2(2*cxy,cxx-cyy);
    return SilhouetteStats(
      cx:mx/max(1,width-1),cy:my/max(1,height-1),
      width:(maxX-minX+1)/width,height:(maxY-minY+1)/height,
      angle:theta,coverage:count/max(1,total),confidence:(weight/count).clamp(0.0,1.0));
  }

  static SilhouetteStats? fromRgba(Uint8List rgba,int width,int height,{int stride=2}){
    if(rgba.length<width*height*4)return null;
    final alpha=List<double>.filled(width*height,0);
    for(var i=0;i<width*height;i++)alpha[i]=rgba[i*4+3]/255.0;
    return fromConfidence(alpha,width,height,stride:stride);
  }
}

class SilhouetteMatch {
  const SilhouetteMatch({
    required this.dx,required this.dy,required this.scale,required this.rotation,
    required this.shapeScore,required this.reliable,required this.hint});
  final double dx,dy,scale,rotation;
  final int shapeScore;
  final bool reliable;
  final String hint;
}

double _wrapPi(double x){
  while(x>pi)x-=2*pi;while(x<-pi)x+=2*pi;return x;
}

SilhouetteMatch compareSilhouettes(SilhouetteStats reference,SilhouetteStats live){
  final areaRef=max(1e-5,reference.width*reference.height);
  final areaLive=max(1e-5,live.width*live.height);
  final scale=sqrt(areaLive/areaRef).clamp(.45,2.2);
  final aspectRef=max(.05,reference.aspect),aspectLive=max(.05,live.aspect);
  final aspectError=log(aspectLive/aspectRef).abs();
  var rotation=_wrapPi(live.angle-reference.angle);
  // Principal axes are equivalent 180 degrees apart.
  if(rotation>pi/2)rotation-=pi;
  if(rotation<-pi/2)rotation+=pi;
  final score=(100*exp(-aspectError*1.65)).round().clamp(0,100);
  final reliable=reference.coverage>.015&&live.coverage>.015&&
    reference.confidence>.45&&live.confidence>.45&&
    reference.width>.06&&reference.height>.08&&live.width>.06&&live.height>.08;
  String hint='Approximate silhouette aligned';
  if(!reliable)hint='Looking for a clear person silhouette';
  else if(aspectLive>aspectRef*1.18)hint='Shape is wider than the reference';
  else if(aspectLive<aspectRef*.84)hint='Shape is narrower than the reference';
  return SilhouetteMatch(dx:live.cx-reference.cx,dy:live.cy-reference.cy,
    scale:scale,rotation:rotation,shapeScore:score,reliable:reliable,hint:hint);
}
