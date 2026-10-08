/// Always preserves a camera original that has already been captured, even if
/// lifecycle ownership ended. Only the current foreground capture may navigate.
Future<T> completeCapturedPhoto<T>({required Future<T> Function() preserve,
    required bool Function() owns,required void Function(T shot) publish})async{
  final shot=await preserve();
  if(owns())publish(shot);
  return shot;
}
