/// ML Kit reports landmarks in the coordinate system after input rotation.
/// The effective rotation includes device compensation on Android; using the
/// sensor orientation alone swaps landscape dimensions incorrectly.
({double width,double height}) poseFrameSize(int width,int height,int rotationDegrees){
  if(width<=0||height<=0)throw ArgumentError('Camera frame dimensions must be positive.');
  if(!const {0,90,180,270}.contains(rotationDegrees)){
    throw ArgumentError('Camera frame rotation must be a quarter turn.');
  }
  final quarterTurn=rotationDegrees==90||rotationDegrees==270;
  return (width:(quarterTurn?height:width).toDouble(),height:(quarterTurn?width:height).toDouble());
}
