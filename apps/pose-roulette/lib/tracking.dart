/// Evidence persistence, independent of alignment score and rendering.
enum TrackingState { search, shape, body }

class EvidenceTracker {
  EvidenceTracker({this.maxAgeMs=1200,this.supportFrames=3,this.lossFrames=3});
  final int maxAgeMs,supportFrames,lossFrames;
  TrackingState state=TrackingState.search;
  int _poseAt=-1,_maskAt=-1,_poseGood=0,_maskGood=0,_poseBad=0,_maskBad=0;
  bool _poseReliable=false,_maskReliable=false;
  // A held state label is not permission to resume coaching. After a negative
  // observation, each lane must earn a new supporting run before reuse.
  bool bodyAvailable(int now)=>_poseReliable&&_poseGood>=supportFrames&&_fresh(_poseAt,now);
  bool shapeAvailable(int now)=>_maskReliable&&_maskGood>=supportFrames&&_fresh(_maskAt,now);
  bool _fresh(int at,int now)=>at>=0&&now>=at&&now-at<=maxAgeMs;
  void reset(){
    state=TrackingState.search;_poseAt=-1;_maskAt=-1;
    _poseGood=0;_maskGood=0;_poseBad=0;_maskBad=0;
    _poseReliable=false;_maskReliable=false;
  }
  void observePose({required int frameAt,required int now,required bool reliable}){
    if(frameAt<=_poseAt||!_fresh(frameAt,now))return;
    if(!_fresh(_poseAt,frameAt)){_poseGood=0;_poseBad=0;}
    _poseAt=frameAt;_poseReliable=reliable;
    if(reliable){_poseGood++;_poseBad=0;}else{_poseGood=0;_poseBad++;}
    advance(now);
  }
  void observeMask({required int frameAt,required int now,required bool reliable}){
    if(frameAt<=_maskAt||!_fresh(frameAt,now))return;
    if(!_fresh(_maskAt,frameAt)){_maskGood=0;_maskBad=0;}
    _maskAt=frameAt;_maskReliable=reliable;
    if(reliable){_maskGood++;_maskBad=0;}else{_maskGood=0;_maskBad++;}
    advance(now);
  }
  void advance(int now){
    final body=bodyAvailable(now),shape=shapeAvailable(now);
    if(body&&_poseGood>=supportFrames){state=TrackingState.body;return;}
    if(state==TrackingState.body){
      if(_fresh(_poseAt,now)&&_poseBad<lossFrames)return;
      state=shape&&_maskGood>=supportFrames?TrackingState.shape:TrackingState.search;
    }
    if(shape&&_maskGood>=supportFrames){state=TrackingState.shape;return;}
    if(state==TrackingState.shape&&(!_fresh(_maskAt,now)||_maskBad>=lossFrames)){
      state=TrackingState.search;
    }
  }
}
