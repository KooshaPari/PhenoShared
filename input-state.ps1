param([int]$Seconds = 600)
$ErrorActionPreference = 'Stop'
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class InputProbe {
 [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L,T,R,B; }
 [StructLayout(LayoutKind.Sequential)] public struct GUI { public int size; public uint flags; public IntPtr active,focus,capture,menu,movesize,caret; public RECT rect; }
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
 [DllImport("user32.dll")] public static extern bool GetGUIThreadInfo(uint t, ref GUI g);
 [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int k);
}
'@
$log = Join-Path $PSScriptRoot ('input-state-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.jsonl')
Write-Output "Logging input state to $log for $Seconds seconds. No keystrokes or window titles are recorded."
$end = (Get-Date).AddSeconds($Seconds)
while ((Get-Date) -lt $end) {
 $h = [InputProbe]::GetForegroundWindow()
 [uint32]$ownerPid = 0
 $thread = [InputProbe]::GetWindowThreadProcessId($h, [ref]$ownerPid)
 $g = New-Object InputProbe+GUI
 $g.size = [Runtime.InteropServices.Marshal]::SizeOf($g)
 $ok = [InputProbe]::GetGUIThreadInfo($thread, [ref]$g)
 $buttons = @{}
 foreach ($key in @{Left=1;Right=2;Middle=4;X1=5;X2=6}.GetEnumerator()) { $buttons[$key.Key] = (([InputProbe]::GetAsyncKeyState($key.Value) -band 0x8000) -ne 0) }
 $p = Get-Process -Id $ownerPid -ErrorAction SilentlyContinue
 [ordered]@{time=(Get-Date -Format o);pid=$ownerPid;process=$p.ProcessName;foreground=$h.ToInt64();guiAvailable=$ok;capture=$g.capture.ToInt64();menu=$g.menu.ToInt64();flags=$g.flags;buttons=$buttons} | ConvertTo-Json -Compress | Add-Content -LiteralPath $log
 Start-Sleep -Seconds 2
}
Write-Output 'Input-state sampling complete.'
