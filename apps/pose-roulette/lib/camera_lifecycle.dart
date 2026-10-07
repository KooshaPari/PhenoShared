/// Invalidates asynchronous camera work across app lifecycle transitions.
class CameraLifecycle {
  int _generation=0;
  bool _foreground=true,_disposed=false;
  int get generation=>_generation;
  bool get foreground=>_foreground&&!_disposed;
  int begin()=>++_generation;
  bool owns(int token)=>foreground&&token==_generation;
  void suspend(){_foreground=false;_generation++;}
  void resume(){if(!_disposed)_foreground=true;}
  void dispose(){_disposed=true;_foreground=false;_generation++;}
}
