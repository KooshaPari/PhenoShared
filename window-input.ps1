param([int]$Seconds = 180, [int]$Interval = 2)
$ErrorActionPreference = 'Stop'
Add-Type @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class WindowInputProbe {
 [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X,Y; }
 [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L,T,R,B; }
 [StructLayout(LayoutKind.Sequential)] public struct GUI { public int size; public uint flags; public IntPtr active,focus,capture,menu,movesize,caret; public RECT rect; }
 public class Window { public long handle; public uint pid,thread; public bool visible,enabled,hung; public long style; public RECT rect; public long capture,menu; public uint guiFlags; }
 public delegate bool EnumProc(IntPtr h, IntPtr p);
 [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr p);
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
 [DllImport("user32.dll")] static extern bool GetGUIThreadInfo(uint t, ref GUI g);
 [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int k);
 [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
 [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT p);
 [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint flags);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr h);
 [DllImport("user32.dll")] static extern bool IsHungAppWindow(IntPtr h);
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
 [DllImport("user32.dll", EntryPoint="GetWindowLongPtrW")] static extern IntPtr GetWindowLongPtr(IntPtr h,int index);
 public static Window[] Windows() {
  var windows=new List<Window>();
  EnumWindows((h,p)=>{
   uint pid; uint thread=GetWindowThreadProcessId(h,out pid);
   GUI g=new GUI(); g.size=Marshal.SizeOf(typeof(GUI)); GetGUIThreadInfo(thread,ref g);
   RECT r; GetWindowRect(h,out r);
   windows.Add(new Window {handle=h.ToInt64(),pid=pid,thread=thread,visible=IsWindowVisible(h),enabled=IsWindowEnabled(h),hung=IsHungAppWindow(h),style=GetWindowLongPtr(h,-20).ToInt64(),rect=r,capture=g.capture.ToInt64(),menu=g.menu.ToInt64(),guiFlags=g.flags});
   return true;
  },IntPtr.Zero);
  return windows.ToArray();
 }
}
'@
$log = Join-Path $PSScriptRoot ('window-input-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.jsonl')
Write-Output "Collecting window ownership and mouse states: $log. No window titles, text, or keyboard input collected."
$end = (Get-Date).AddSeconds($Seconds)
$count=0
while ((Get-Date) -lt $end) {
 $foreground=[WindowInputProbe]::GetForegroundWindow().ToInt64()
 $point=New-Object WindowInputProbe+POINT
 [void][WindowInputProbe]::GetCursorPos([ref]$point)
 $under=[WindowInputProbe]::WindowFromPoint($point)
 $root=[WindowInputProbe]::GetAncestor($under,2).ToInt64()
 $names=@{}
 Get-Process -ErrorAction SilentlyContinue | ForEach-Object { $names[[uint32]$_.Id]=$_.ProcessName }
 $windows=@([WindowInputProbe]::Windows() | Where-Object { $_.handle -eq $foreground -or $_.handle -eq $root -or $_.capture -ne 0 -or $_.menu -ne 0 -or ($_.visible -and (($_.style -band 8) -ne 0 -or -not $_.enabled -or $_.hung)) } | ForEach-Object {
  [ordered]@{handle=$_.handle;pid=$_.pid;process=$names[$_.pid];thread=$_.thread;visible=$_.visible;enabled=$_.enabled;hung=$_.hung;extendedStyle=$_.style;rect=@($_.rect.L,$_.rect.T,$_.rect.R,$_.rect.B);capture=$_.capture;menu=$_.menu;guiFlags=$_.guiFlags}
 })
 $buttons=@{}
 foreach ($key in @{Left=1;Right=2;Middle=4;X1=5;X2=6}.GetEnumerator()) { $buttons[$key.Key]=(([WindowInputProbe]::GetAsyncKeyState($key.Value) -band 0x8000) -ne 0) }
 [ordered]@{time=(Get-Date -Format o);foreground=$foreground;underPointer=$root;buttons=$buttons;windows=$windows} | ConvertTo-Json -Depth 6 -Compress | Add-Content -LiteralPath $log
 $count++
 if (($count % 15) -eq 0) { Write-Output "JCODE_PROGRESS {`"current`":$count,`"message`":`"Window/input snapshots collected`"}" }
 Start-Sleep -Seconds $Interval
}
Write-Output "Completed $count input snapshots. Log: $log"
