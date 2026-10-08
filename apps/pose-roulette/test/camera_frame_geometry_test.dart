import 'package:flutter_test/flutter_test.dart';
import 'package:pose_roulette/camera_frame_geometry.dart';

void main(){
  test('upright portrait input swaps dimensions for either quarter turn',(){
    for(final rotation in [90,270]){
      final frame=poseFrameSize(1920,1080,rotation);
      expect(frame.width,1080);expect(frame.height,1920);
    }
  });
  test('compensated landscape input retains original dimensions',(){
    // A 90-degree sensor and 90-degree rear-camera compensation produce zero
    // input rotation. ML Kit landmark (960,540) must remain at frame center.
    for(final rotation in [0,180]){
      final frame=poseFrameSize(1920,1080,rotation);
      expect(960/frame.width,.5);expect(540/frame.height,.5);
      expect(1920/frame.width,1);expect(1080/frame.height,1);
    }
  });
  test('rotation-normalized geometry has correct aspect for all orientations',(){
    for(final rotation in [0,90,180,270]){
      final frame=poseFrameSize(1280,720,rotation);
      expect(frame.width/frame.height,rotation==90||rotation==270?720/1280:1280/720);
    }
  });
  test('invalid dimensions and non-quarter-turn rotation are rejected',(){
    expect(()=>poseFrameSize(0,720,0),throwsArgumentError);
    expect(()=>poseFrameSize(1280,-1,0),throwsArgumentError);
    expect(()=>poseFrameSize(1280,720,45),throwsArgumentError);
  });
}
