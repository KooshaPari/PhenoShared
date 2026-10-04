import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/domain.dart';
import 'package:pose_roulette/guide.dart';
import 'package:pose_roulette/pose_fit.dart';

void main(){
  TestWidgetsFlutterBinding.ensureInitialized();
  for(final dimensions in [[200,400,800,500],[400,200,500,800]]){
    for(final mirror in [false,true]){
      test('landmarks match contain-fit renderer $dimensions mirror=$mirror',()async{
        final recorder=ui.PictureRecorder();
        Canvas(recorder).drawRect(const Rect.fromLTWH(0,0,1,1),Paint());
        final picture=recorder.endRecording();
        final image=await picture.toImage(dimensions[0],dimensions[1]);
        final size=Size(dimensions[2].toDouble(),dimensions[3].toDouble());
        final matrix=guideTransform(size,image,.13,-.07,1.3,.6,mirror);
        final projected=transformReference({'point':const PosePoint(.2,.8,0,1)},
          x:.13,y:-.07,scale:1.3,angle:.6,mirror:mirror,
          sourceWidth:image.width.toDouble(),sourceHeight:image.height.toDouble(),
          viewportWidth:size.width,viewportHeight:size.height)['point']!;
        final pixel=MatrixUtils.transformPoint(matrix,Offset(image.width*.2,image.height*.8));
        expect(projected.x,closeTo(pixel.dx/size.width,1e-9));
        expect(projected.y,closeTo(pixel.dy/size.height,1e-9));
        image.dispose();picture.dispose();
      });
    }
  }
  test('partial or invalid dimensions reject projection',(){
    final pose={'point':const PosePoint(.2,.8,0,1)};
    expect(transformReference(pose,x:0,y:0,scale:1,angle:0,mirror:false,sourceWidth:200),isEmpty);
    expect(transformReference(pose,x:0,y:0,scale:double.nan,angle:0,mirror:false),isEmpty);
  });
}
