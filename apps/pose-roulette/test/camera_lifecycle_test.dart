import 'dart:async';
import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/camera_lifecycle.dart';

void main(){
  test('background during pending initialization prevents publication',()async{
    final owner=CameraLifecycle(),initialized=Completer<void>();
    final token=owner.begin();var published=false,disposed=false;
    final pending=initialized.future.then((_){
      if(!owner.owns(token)){disposed=true;return;}
      published=true;
    });
    owner.suspend();initialized.complete();await pending;
    expect(published,false);expect(disposed,true);
  });
  test('resume cannot revive pre-background completion',()async{
    final owner=CameraLifecycle(),old=Completer<void>(),fresh=Completer<void>();
    final first=owner.begin();final published=<int>[],released=<int>[];
    Future<void> completion(Completer<void> pending,int token)=>pending.future.then((_){
      if(owner.owns(token)){published.add(token);}else{released.add(token);}
    });
    final previous=completion(old,first);
    owner.suspend();owner.resume();final second=owner.begin();
    final current=completion(fresh,second);
    fresh.complete();await current;old.complete();await previous;
    expect(published,[second]);expect(released,[first]);
  });
  test('dispose invalidates in-flight ownership permanently',(){
    final owner=CameraLifecycle();final token=owner.begin();
    owner.dispose();owner.resume();
    expect(owner.foreground,false);expect(owner.owns(token),false);
    expect(owner.owns(owner.begin()),false);
  });
  test('superseded camera cannot publish while still foreground',(){
    final owner=CameraLifecycle();final first=owner.begin(),second=owner.begin();
    expect(owner.owns(first),false);expect(owner.owns(second),true);
  });
}
