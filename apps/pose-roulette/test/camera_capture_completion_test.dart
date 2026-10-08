import 'dart:async';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/camera_capture_completion.dart';
import 'package:pose_roulette/camera_lifecycle.dart';

void main(){
  test('current foreground capture preserves then publishes the exact shot',()async{
    final owner=CameraLifecycle(),token=owner.begin(),events=<String>[];
    final shot=Object();
    final result=await completeCapturedPhoto(preserve:()async{events.add('preserve');return shot;},
      owns:()=>owner.owns(token),publish:(value){expect(identical(value,shot),true);events.add('publish');});
    expect(identical(result,shot),true);expect(events,['preserve','publish']);
  });
  test('background during original persistence preserves without stale navigation',()async{
    final owner=CameraLifecycle(),token=owner.begin(),saved=Completer<Object>();
    var publications=0;final shot=Object();
    final pending=completeCapturedPhoto(preserve:()=>saved.future,owns:()=>owner.owns(token),
      publish:(_)=>publications++);
    owner.suspend();saved.complete(shot);
    expect(identical(await pending,shot),true);expect(publications,0);
  });
  test('resume and successor cannot revive older captured completion',()async{
    final owner=CameraLifecycle(),token=owner.begin(),saved=Completer<Object>();
    var publications=0;
    final pending=completeCapturedPhoto(preserve:()=>saved.future,owns:()=>owner.owns(token),
      publish:(_)=>publications++);
    owner.suspend();owner.resume();owner.begin();saved.complete(Object());
    await pending;expect(publications,0);
  });
  test('capture arriving after disposal still preserves the original',()async{
    final owner=CameraLifecycle(),token=owner.begin();owner.dispose();
    var preserved=0,publications=0;
    await completeCapturedPhoto(preserve:()async{preserved++;return Object();},
      owns:()=>owner.owns(token),publish:(_)=>publications++);
    expect(preserved,1);expect(publications,0);
  });
  test('preservation failure never publishes a missing shot',()async{
    var publications=0;
    await expectLater(completeCapturedPhoto<Object>(preserve:()async=>throw StateError('disk full'),
      owns:()=>true,publish:(_)=>publications++),throwsStateError);
    expect(publications,0);
  });
}
