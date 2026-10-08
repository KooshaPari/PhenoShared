import 'dart:ui' as ui;
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import '../lib/guide.dart';
import '../lib/articulated_mesh.dart';

void main(){
  testWidgets('active ghost pixels follow qualified mesh; off draws nothing',(tester)async{
    // Engine rasterization completes outside the widget test's FakeAsync zone.
    // Keep each engine wait bounded and still inspect its actual pixels.
    final image=await tester.runAsync<ui.Image>(()async{
      final recorder=ui.PictureRecorder(),canvas=Canvas(recorder);
      canvas.drawRect(const Rect.fromLTWH(40,20,20,60),Paint()..color=Colors.white);
      final picture=recorder.endRecording();
      try{return await picture.toImage(100,100).timeout(const Duration(seconds:10));}
      finally{picture.dispose();}
    });
    expect(image,isNotNull);
    final a=<String,Point<double>>{
      'leftShoulder':const Point(.4,.25),'rightShoulder':const Point(.6,.25),
      'leftHip':const Point(.4,.55),'rightHip':const Point(.6,.55),
      'leftElbow':const Point(.3,.4),'rightElbow':const Point(.7,.4),
      'leftWrist':const Point(.2,.5),'rightWrist':const Point(.8,.5)};
    final b={for(final e in a.entries)e.key:Point(e.value.x+.025,e.value.y)};
    final mesh=buildArticulatedMesh(a,b,observedLive:b)!;
    final key=GlobalKey();
    Future<List<int>> render(ArticulatedMesh? warp,{String mode='ghost'})async{
      await tester.pumpWidget(MaterialApp(home:Center(child:SizedBox(width:100,height:100,
        child:RepaintBoundary(key:key,child:GuideLayer(source:image!,mask:null,mode:mode,
          opacity:1,dim:0,blur:0,x:0,y:0,scale:1,angle:0,mirror:false,mesh:warp))))));
      await tester.pump();
      final boundary=key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
      final pixels=await tester.runAsync<List<int>>(()async{
        final raster=await boundary.toImage().timeout(const Duration(seconds:10));
        try{
          final data=await raster.toByteData(format:ui.ImageByteFormat.rawRgba)
            .timeout(const Duration(seconds:10));
          expect(data,isNotNull);
          return data!.buffer.asUint8List().toList();
        }finally{raster.dispose();}
      });
      expect(pixels,isNotNull);
      return pixels!;
    }
    try{
      final rigid=await render(null),warped=await render(mesh),off=await render(mesh,mode:'off');
      expect(rigid.length,100*100*4);expect(warped.length,rigid.length);expect(off.length,rigid.length);
      expect(rigid.any((v)=>v!=0),isTrue);
      expect(List.generate(rigid.length,(i)=>rigid[i]!=warped[i]).where((v)=>v).length,greaterThan(20));
      expect(off.every((v)=>v==0),isTrue);
    }finally{
      await tester.pumpWidget(const SizedBox());image!.dispose();
    }
  });
}
