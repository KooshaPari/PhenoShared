param([int]$Seconds=600)
$ErrorActionPreference='Stop'
Add-Type @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class CaptureEvents {
 public class Record {public string time,windowClass; public uint eventId,pid,thread; public long window;}
 [StructLayout(LayoutKind.Sequential)] public struct POINT {public int x,y;}
 [StructLayout(LayoutKind.Sequential)] public struct MSG {public IntPtr hwnd; public uint message; public UIntPtr wParam; public IntPtr lParam; public uint time; public POINT pt; public uint lPrivate;}
 delegate void WinEventProc(IntPtr hook,uint evt,IntPtr hwnd,int obj,int child,uint thread,uint ms);
 static WinEventProc callback=OnEvent;
 static List<Record> records=new List<Record>();
 static IntPtr hook;
 [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint min,uint max,IntPtr module,WinEventProc callback,uint pid,uint thread,uint flags);
 [DllImport("user32.dll")] static extern bool UnhookWinEvent(IntPtr hook);
 [DllImport("user32.dll")] static extern bool PeekMessage(out MSG m,IntPtr h,uint min,uint max,uint remove);
 [DllImport("user32.dll")] static extern bool TranslateMessage(ref MSG m);
 [DllImport("user32.dll")] static extern IntPtr DispatchMessage(ref MSG m);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder s,int max);
 static void OnEvent(IntPtr h,uint evt,IntPtr hwnd,int obj,int child,uint thread,uint ms) {
  if(evt!=3 && evt!=8 && evt!=9) return;
  uint pid; GetWindowThreadProcessId(hwnd,out pid);
  var cls=new StringBuilder(256); GetClassName(hwnd,cls,256);
  records.Add(new Record {time=DateTimeOffset.Now.ToString("o"),eventId=evt,pid=pid,thread=thread,window=hwnd.ToInt64(),windowClass=cls.ToString()});
 }
 public static void Start() {hook=SetWinEventHook(3,9,IntPtr.Zero,callback,0,0,0); if(hook==IntPtr.Zero) throw new Exception("SetWinEventHook failed");}
 public static Record[] Drain() {MSG m; while(PeekMessage(out m,IntPtr.Zero,0,0,1)) {TranslateMessage(ref m);DispatchMessage(ref m);} var result=records.ToArray();records.Clear();return result;}
 public static void Stop() {if(hook!=IntPtr.Zero) UnhookWinEvent(hook);hook=IntPtr.Zero;}
}
'@
$log=Join-Path $PSScriptRoot ('capture-events-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.jsonl')
Write-Output "Observing foreground and mouse-capture transitions for $Seconds seconds. Log: $log. No keyboard input or window titles collected."
[CaptureEvents]::Start()
$end=(Get-Date).AddSeconds($Seconds)
$checkpoint=(Get-Date).AddSeconds(30)
$total=0
try {
 while ((Get-Date) -lt $end) {
  foreach($e in [CaptureEvents]::Drain()) {
   $p=Get-Process -Id $e.pid -ErrorAction SilentlyContinue
   [ordered]@{time=$e.time;eventId=$e.eventId;event=(@{3='foreground';8='capture-start';9='capture-end'})[[int]$e.eventId];pid=$e.pid;process=$p.ProcessName;thread=$e.thread;window=$e.window;windowClass=$e.windowClass} | ConvertTo-Json -Compress | Add-Content -LiteralPath $log
   $total++
  }
  if ((Get-Date) -ge $checkpoint) {Write-Output "JCODE_PROGRESS {`"current`":$total,`"message`":`"Foreground/capture events observed`"}"; $checkpoint=(Get-Date).AddSeconds(30)}
  Start-Sleep -Milliseconds 100
 }
} finally {[CaptureEvents]::Stop()}
Write-Output "Completed event trace: $total events. Log: $log"
