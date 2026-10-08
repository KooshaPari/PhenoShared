import 'dart:math';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import '../lib/capture.dart';
import '../lib/pose_fit.dart';
import '../lib/tracking.dart';
import '../lib/articulated_mesh.dart';

void main(){
  testWidgets('320px coach HUD keeps metrics below status without overflow',(tester)async{
    tester.view.physicalSize=const Size(320,240);
    tester.view.devicePixelRatio=1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final now=DateTime.now().millisecondsSinceEpoch;
    final tracking=EvidenceTracker(supportFrames:1,maxAgeMs:60000);
    tracking.observePose(frameAt:now,now:now,reliable:true);
    final mesh=ArticulatedMesh(
      [const Point<double>(0,0),const Point<double>(1,0),const Point<double>(0,1)],
      [const Point<double>(0,0),const Point<double>(1,0),const Point<double>(0,1)],
      [[0,1,2]],.035,.067,.048);
    const result=FitResult(score:78,shape:82,framing:64,
      hint:'Move your left shoulder slightly farther right to match the reference',
      perJoint:{'leftShoulder':.8,'rightShoulder':.8,'leftHip':.8,'rightHip':.8,
        'leftElbow':.7,'rightElbow':.7,'leftWrist':.6,'rightWrist':.6},visible:8,total:13);
    await tester.pumpWidget(MaterialApp(home:MediaQuery(
      data:const MediaQueryData(size:Size(320,240),textScaler:TextScaler.linear(1.6)),
      child:Scaffold(body:FitHud(result:result,silhouette:null,mode:'coach',
        preparing:false,tracking:tracking,mesh:mesh)))));
    expect(tester.takeException(),isNull);
    final status=find.text('BODY 78');
    final metrics=find.text('Guide shift 3.5% · remaining 4.8% frame');
    expect(status,findsOneWidget);expect(metrics,findsOneWidget);
    expect(tester.getTopLeft(metrics).dy,greaterThan(tester.getBottomLeft(status).dy));
    expect(tester.getSize(metrics).width,lessThanOrEqualTo(320));
    expect(tester.widget<Text>(metrics).maxLines,2);
  });
}
