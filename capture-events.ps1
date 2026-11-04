param([int]$Seconds=600)
$ErrorActionPreference='Stop'
Add-Type @'
using System;
using System.Collections.Concurrent;
using System.Threading;
using System.Runtime.InteropServices;
using System.Text;
public static class CaptureEvents {
 public class Record {public string time,windowClass; public uint eventId,pid,thread; public long window;}
 [StructLayout(LayoutKind.Sequential)] public struct POINT {public int x,y;}
 [StructLayout(LayoutKind.Sequential)] public struct MSG {public IntPtr hwnd; public uint message; public UIntPtr wParam; public IntPtr lParam; public uint time; public POINT pt; public uint lPrivate;}
 delegate void WinEventProc(IntPtr hook,uint evt,IntPtr hwnd,int obj,int child,uint thread,uint ms);
 static WinEventProc callback=OnEvent;
 static ConcurrentQueue<Record> records=new ConcurrentQueue<Record>();
 static IntPtr hook;
 static Thread pump;
 static volatile bool running;
 static ManualResetEventSlim ready=new ManualResetEventSlim(false);
 public static string Error;
 public static long PumpTick;
 public static long Clock {get {return DateTime.UtcNow.Ticks;}}
 [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint min,uint max,IntPtr module,WinEventProc callback,uint pid,uint thread,uint flags);
 [DllImport("user32.dll")] static extern bool UnhookWinEvent(IntPtr hook);
 [DllImport("user32.dll")] static extern bool PeekMessage(out MSG m,IntPtr h,uint min,uint max,uint remove);
 [DllImport("user32.dll")] static extern bool TranslateMessage(ref MSG m);
 [DllImport("user32.dll")] static extern IntPtr DispatchMessage(ref MSG m);
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder s,int max);
 static void OnEvent(IntPtr h,uint evt,IntPtr hwnd,int obj,int child,uint thread,uint ms) {
  if(evt!=3 && evt!=8 && evt!=9 && evt!=32) return;
  RecordWindow(evt,hwnd,thread);
 }
 static void RecordWindow(uint evt,IntPtr hwnd,uint thread) {
  uint pid; uint actualThread=GetWindowThreadProcessId(hwnd,out pid);
  if(thread==0) thread=actualThread;
  var cls=new StringBuilder(256); GetClassName(hwnd,cls,256);
  records.Enqueue(new Record {time=DateTimeOffset.Now.ToString("o"),eventId=evt,pid=pid,thread=thread,window=hwnd.ToInt64(),windowClass=cls.ToString()});
 }
 static void Pump() {
  try {
   hook=SetWinEventHook(3,32,IntPtr.Zero,callback,0,0,0);
   if(hook==IntPtr.Zero) throw new Exception("SetWinEventHook failed");
   Interlocked.Exchange(ref PumpTick,DateTime.UtcNow.Ticks);
   ready.Set();
   IntPtr previousForeground=GetForegroundWindow();
   long nextPoll=DateTime.UtcNow.Ticks;
   while(running) {
    MSG m;
    for(int i=0;i<128 && running && PeekMessage(out m,IntPtr.Zero,0,0,1);i++) {TranslateMessage(ref m);DispatchMessage(ref m);}
    long now=DateTime.UtcNow.Ticks;
    if(now>=nextPoll) {
     IntPtr foreground=GetForegroundWindow();
     if(foreground!=previousForeground && (foreground==IntPtr.Zero || previousForeground==IntPtr.Zero)) RecordWindow(256,foreground,0);
     previousForeground=foreground; nextPoll=now+1000000;
    }
    Interlocked.Exchange(ref PumpTick,now);
    Thread.Sleep(20);
   }
  } catch(Exception e) {Error=e.Message; ready.Set();}
  finally {if(hook!=IntPtr.Zero) UnhookWinEvent(hook);hook=IntPtr.Zero;}
 }
 public static void Start() {
  running=true; pump=new Thread(Pump); pump.IsBackground=true; pump.Start();
  if(!ready.Wait(5000)) throw new Exception("Observer initialization timed out");
  if(Error!=null) throw new Exception(Error);
 }
 public static Record[] Drain() {
  var result=new System.Collections.Generic.List<Record>(); Record item;
  while(records.TryDequeue(out item)) result.Add(item);
  return result.ToArray();
 }
 public static void Stop() {running=false; if(pump!=null) pump.Join(1000);}
}
'@
$log=Join-Path $PSScriptRoot ('capture-events-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.jsonl')
Write-Output "Observing foreground, mouse-capture, and desktop-switch transitions for $Seconds seconds. Log: $log. No keyboard input or window titles collected."
[CaptureEvents]::Start()
$end=(Get-Date).AddSeconds($Seconds)
$checkpoint=(Get-Date).AddSeconds(30)
$total=0
try {
 while ((Get-Date) -lt $end) {
  if ([CaptureEvents]::Error) {throw [CaptureEvents]::Error}
  if (([CaptureEvents]::Clock - [CaptureEvents]::PumpTick) -gt 100000000) {throw 'Observer message pump stalled. This trace is incomplete.'}
  foreach($e in [CaptureEvents]::Drain()) {
   $p=Get-Process -Id $e.pid -ErrorAction SilentlyContinue
   [ordered]@{time=$e.time;eventId=$e.eventId;event=(@{3='foreground';8='capture-start';9='capture-end';32='desktop-switch';256='foreground-null-transition'})[[int]$e.eventId];pid=$e.pid;process=$p.ProcessName;thread=$e.thread;window=$e.window;windowClass=$e.windowClass} | ConvertTo-Json -Compress | Add-Content -LiteralPath $log
   $total++
  }
  if ((Get-Date) -ge $checkpoint) {$elapsed=[int]($Seconds-($end-(Get-Date)).TotalSeconds); Write-Output "JCODE_PROGRESS {`"current`":$elapsed,`"total`":$Seconds,`"unit`":`"seconds`",`"message`":`"Input observer alive, $total events observed`"}"; $checkpoint=(Get-Date).AddSeconds(30)}
  Start-Sleep -Milliseconds 100
 }
} finally {[CaptureEvents]::Stop()}
Write-Output "Completed event trace: $total events. Log: $log"
