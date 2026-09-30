import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/silhouette_fit.dart';

List<double> rectMask(int w,int h,int left,int top,int right,int bottom){
  final a=List<double>.filled(w*h,0);
  for(var y=top;y<bottom;y++)for(var x=left;x<right;x++)a[y*w+x]=1;
  return a;
}

void main(){
  test('silhouette stats recover centroid and bounds',(){
    final s=SilhouetteStats.fromConfidence(rectMask(100,100,20,10,80,90),100,100,stride:1)!;
    expect(s.cx,closeTo(.5,.02));
    expect(s.cy,closeTo(.5,.02));
    expect(s.width,closeTo(.6,.02));
    expect(s.height,closeTo(.8,.02));
    expect(s.coverage,closeTo(.48,.02));
  });

  test('coarse match reports wider live silhouette without hiding it',(){
    final ref=SilhouetteStats.fromConfidence(rectMask(100,100,30,10,70,90),100,100,stride:1)!;
    final live=SilhouetteStats.fromConfidence(rectMask(100,100,20,10,80,90),100,100,stride:1)!;
    final m=compareSilhouettes(ref,live);
    expect(m.reliable,isTrue);
    expect(m.shapeScore,lessThan(100));
    expect(m.hint,contains('wider'));
  });

  test('translation does not change shape score',(){
    final ref=SilhouetteStats.fromConfidence(rectMask(100,100,20,20,60,80),100,100,stride:1)!;
    final live=SilhouetteStats.fromConfidence(rectMask(100,100,35,25,75,85),100,100,stride:1)!;
    final m=compareSilhouettes(ref,live);
    expect(m.shapeScore,greaterThan(95));
    expect(m.dx,greaterThan(.1));
  });

  test('tiny noisy masks are not reliable',(){
    final tiny=SilhouetteStats.fromConfidence(rectMask(100,100,49,49,52,52),100,100,stride:1);
    expect(tiny,isNull);
  });
}
