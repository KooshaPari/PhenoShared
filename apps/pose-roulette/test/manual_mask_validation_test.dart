import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/guide.dart';
import 'package:pose_roulette/manual_mask_validation.dart';

Future<ui.Image> picture(Color color)async{
  final recorder=ui.PictureRecorder();
  Canvas(recorder).drawRect(const Rect.fromLTWH(0,0,64,64),Paint()..color=color);
  final result=recorder.endRecording();
  try{return await result.toImage(64,64);}finally{result.dispose();}
}

void main(){
  test('transparent guide rejects without fabricating readiness; visible retry accepts',(){
    final rgba=Uint8List(64*64*4);
    expect(()=>validateManualMask(rgba,64,64),throwsFormatException);
    rgba[3]=255;
    expect(()=>validateManualMask(rgba,64,64),returnsNormally);
    expect(()=>validateManualMask(Uint8List(3),1,1),throwsFormatException);
  });
  testWidgets('Clear empty correction stays open and Reset permits visible retry',(tester)async{
    final source=(await tester.runAsync(()=>picture(Colors.blue)))!,mask=(await tester.runAsync(()=>picture(Colors.white)))!;
    MaskEditResult? result;BuildContext? host;
    await tester.pumpWidget(MaterialApp(home:Builder(builder:(context){host=context;return const Scaffold();})));
    Navigator.of(host!).push<MaskEditResult>(MaterialPageRoute(builder:(_)=>MaskEditor(source:source,mask:mask))).then((value)=>result=value);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Clear'));await tester.pump();
    final apply=tester.widget<FilledButton>(find.widgetWithText(FilledButton,'Use this corrected guide')).onPressed!;
    // Await the actual button handler outside FakeAsync so native image
    // rasterization finishes before assertions about navigation or notices.
    await tester.runAsync(()async{await (apply as dynamic)();});await tester.pumpAndSettle();
    expect(result,isNull);expect(find.byType(MaskEditor),findsOneWidget);
    expect(find.textContaining('corrected guide is empty'),findsOneWidget);
    await tester.tap(find.text('Reset'));await tester.pump();
    final retry=tester.widget<FilledButton>(find.widgetWithText(FilledButton,'Use this corrected guide')).onPressed!;
    await tester.runAsync(()async{await (retry as dynamic)();});await tester.pumpAndSettle();
    expect(result?.png,isNotNull);expect(find.byType(MaskEditor),findsNothing);
    await tester.pumpWidget(const SizedBox.shrink());source.dispose();mask.dispose();
  });
  testWidgets('editor snapshot survives background disposal of original handles',(tester)async{
    final source=(await tester.runAsync(()=>picture(Colors.blue)))!,mask=(await tester.runAsync(()=>picture(Colors.white)))!;
    final editor=MaskEditor.snapshot(source:source,mask:mask);
    source.dispose();mask.dispose();
    await tester.pumpWidget(MaterialApp(home:editor));
    await tester.tap(find.text('Reset'));await tester.pump();
    expect(tester.takeException(),isNull);
    await tester.pumpWidget(const SizedBox.shrink());
  });
}
