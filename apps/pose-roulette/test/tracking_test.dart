import 'package:flutter_test/flutter_test.dart';
import '../lib/tracking.dart';

void main(){
  test('mask-only locks after three independent frames',(){
    final t=EvidenceTracker();
    for(final at in [0,100]){t.observeMask(frameAt:at,now:at,reliable:true);}
    expect(t.state,TrackingState.search);
    t.observeMask(frameAt:200,now:200,reliable:true);
    expect(t.state,TrackingState.shape);
    expect(t.bodyAvailable(200),false);
  });
  test('duplicate and stale results do not manufacture persistence',(){
    final t=EvidenceTracker();
    for(var i=0;i<5;i++){t.observePose(frameAt:0,now:0,reliable:true);}
    t.observePose(frameAt:100,now:2000,reliable:true);
    expect(t.state,TrackingState.search);
    expect(t.bodyAvailable(2000),false);
  });
  test('body loss suppresses coaching immediately but holds label briefly',(){
    final t=EvidenceTracker();
    for(final at in [0,100,200]){
      t.observeMask(frameAt:at,now:at,reliable:true);
      t.observePose(frameAt:at,now:at,reliable:true);
    }
    expect(t.state,TrackingState.body);
    t.observePose(frameAt:300,now:300,reliable:false);
    expect(t.state,TrackingState.body);
    expect(t.bodyAvailable(300),false);
    t.observePose(frameAt:400,now:400,reliable:false);
    t.observePose(frameAt:500,now:500,reliable:false);
    expect(t.state,TrackingState.shape);
    t.advance(2000);
    expect(t.state,TrackingState.search);
  });
  test('expiry and camera reset require new supporting frames',(){
    final t=EvidenceTracker();
    for(final at in [0,100,200]){t.observePose(frameAt:at,now:at,reliable:true);}
    t.advance(1500);
    expect(t.state,TrackingState.search);
    t.observePose(frameAt:1600,now:1600,reliable:true);
    expect(t.state,TrackingState.search);
    t.reset();
    expect(t.bodyAvailable(1600),false);
  });
  test('held BODY cannot resume coaching after one recovery frame',(){
    final t=EvidenceTracker();
    for(final at in [0,100,200]){t.observePose(frameAt:at,now:at,reliable:true);}
    t.observePose(frameAt:300,now:300,reliable:false);
    t.observePose(frameAt:400,now:400,reliable:true);
    expect(t.state,TrackingState.body);
    expect(t.bodyAvailable(400),false);
    t.observePose(frameAt:500,now:500,reliable:true);
    expect(t.bodyAvailable(500),false);
    t.observePose(frameAt:600,now:600,reliable:true);
    expect(t.bodyAvailable(600),true);
  });
  test('held SHAPE must requalify after unreliable mask',(){
    final t=EvidenceTracker();
    for(final at in [0,100,200]){t.observeMask(frameAt:at,now:at,reliable:true);}
    t.observeMask(frameAt:300,now:300,reliable:false);
    t.observeMask(frameAt:400,now:400,reliable:true);
    expect(t.state,TrackingState.shape);
    expect(t.shapeAvailable(400),false);
    t.observeMask(frameAt:500,now:500,reliable:true);
    t.observeMask(frameAt:600,now:600,reliable:true);
    expect(t.shapeAvailable(600),true);
  });
  test('pose recovery does not suppress independently qualified mask',(){
    final t=EvidenceTracker();
    for(final at in [0,100,200]){
      t.observeMask(frameAt:at,now:at,reliable:true);
      t.observePose(frameAt:at,now:at,reliable:true);
    }
    t.observePose(frameAt:300,now:300,reliable:false);
    t.observePose(frameAt:400,now:400,reliable:true);
    expect(t.bodyAvailable(400),false);
    expect(t.shapeAvailable(400),true);
  });
  test('out-of-order positive cannot repair a newer negative',(){
    final t=EvidenceTracker();
    for(final at in [0,100,200]){t.observePose(frameAt:at,now:at,reliable:true);}
    t.observePose(frameAt:400,now:400,reliable:false);
    t.observePose(frameAt:300,now:400,reliable:true);
    expect(t.bodyAvailable(400),false);
  });
}
