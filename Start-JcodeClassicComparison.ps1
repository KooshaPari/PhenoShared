param(
 [Parameter(Mandatory=$true)][ValidatePattern('^session_[A-Za-z0-9_]+$')][string]$SessionId,
 [string]$WorkingDirectory=$env:USERPROFILE,
 [ValidateRange(0,300)][int]$DelaySeconds=30,
 [switch]$PlanOnly
)
$ErrorActionPreference='Stop'
$hostPath=Join-Path $env:WINDIR 'System32\conhost.exe'
$jcode=(Get-Command jcode.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
if(-not (Test-Path -LiteralPath $hostPath -PathType Leaf)){throw 'Classic console host is unavailable.'}
if(-not (Test-Path -LiteralPath $WorkingDirectory -PathType Container)){throw 'Working directory does not exist.'}
$start=New-Object Diagnostics.ProcessStartInfo
$entry=Join-Path $PSScriptRoot 'ClassicSessionEntry.ps1'
$shell=Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
if(-not (Test-Path -LiteralPath $entry -PathType Leaf)){throw 'Classic-console entry script is missing.'}
$start.FileName=$env:ComSpec
$start.Arguments='/d /c start "Jcode classic-console comparison" /D "'+$WorkingDirectory+'" "'+$hostPath+'" "'+$shell+'" -NoLogo -NoProfile -NoExit -File "'+$entry+'" -SessionId '+$SessionId+' -JcodePath "'+$jcode+'" -WorkingDirectory "'+$WorkingDirectory+'"'
$start.WorkingDirectory=$WorkingDirectory
$start.UseShellExecute=$false
$start.CreateNoWindow=$false
$removed=@()
foreach($name in @('WT_SESSION','WT_PROFILE_ID','TERM_PROGRAM','TERM_PROGRAM_VERSION','WEZTERM_PANE','WEZTERM_EXECUTABLE','VSCODE_INJECTION')){
 if($start.EnvironmentVariables.ContainsKey($name)){$start.EnvironmentVariables.Remove($name);$removed+=$name}
}
$plan=[ordered]@{host=$hostPath;bootstrap=$start.FileName;arguments=$start.Arguments;workingDirectory=$start.WorkingDirectory;removedChildEnvironmentNames=$removed;delaySeconds=$DelaySeconds;planOnly=[bool]$PlanOnly}
$plan | ConvertTo-Json -Depth 4 -Compress | Write-Output
if($PlanOnly){return}
Write-Output "Waiting $DelaySeconds seconds so the current agent turn can finish before the client takeover. No existing process will be terminated."
Start-Sleep -Seconds $DelaySeconds
$launchTime=Get-Date
$hostProcess=[Diagnostics.Process]::Start($start)
if(-not $hostProcess){throw 'The console launch returned no process.'}
$clients=@()
$newShells=@()
$all=@()
for($attempt=0;$attempt -lt 10;$attempt++){
 Start-Sleep -Seconds 2
 $all=@(Get-CimInstance Win32_Process)
 $clients=@($all | Where-Object {$_.Name -eq 'jcode.exe' -and $_.CreationDate -ge $launchTime.AddSeconds(-1) -and $_.CommandLine -match ('--resume\s+'+[regex]::Escape($SessionId)+'(?:\s|$)')})
 $newShells=@($all | Where-Object {$_.Name -eq 'powershell.exe' -and $_.CreationDate -ge $launchTime.AddSeconds(-1) -and $_.CommandLine -like ('*'+$entry+'*') -and $_.CommandLine -like ('*'+$SessionId+'*')})
 if($clients.Count -and $newShells.Count){break}
}
if(-not $clients.Count){throw 'No new resumed Jcode client survived. The comparison shell should remain open with its startup error, and classic-entry JSONL records its exit status. The existing session was not terminated.'}
$newHosts=@($all | Where-Object {$_.Name -eq 'conhost.exe' -and $_.ProcessId -in @($newShells.ParentProcessId)})
Add-Type @'
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class ClassicHostCheck {
 public class Window {public uint pid; public long handle; public string windowClass; public bool visible;}
 public delegate bool EnumProc(IntPtr h,IntPtr p);
 [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb,IntPtr p);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder s,int n);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
 public static Window[] ForPids(uint[] pids){
  var allowed=new HashSet<uint>(pids);var rows=new List<Window>();
  EnumWindows((h,p)=>{uint pid;GetWindowThreadProcessId(h,out pid);if(allowed.Contains(pid)){var cls=new StringBuilder(256);GetClassName(h,cls,256);rows.Add(new Window{pid=pid,handle=h.ToInt64(),windowClass=cls.ToString(),visible=IsWindowVisible(h)});}return true;},IntPtr.Zero);
  return rows.ToArray();
 }
}
'@
$pids=@($newHosts | ForEach-Object {[uint32]$_.ProcessId})+@($newShells | ForEach-Object {[uint32]$_.ProcessId})+@($clients | ForEach-Object {[uint32]$_.ProcessId})
$windows=@([ClassicHostCheck]::ForPids([uint32[]]$pids))
$classic=@($windows | Where-Object {$_.windowClass -eq 'ConsoleWindowClass' -and $_.visible})
$report=[ordered]@{time=(Get-Date -Format o);sessionId=$SessionId;bootstrapPid=$hostProcess.Id;conhostPids=@($newHosts.ProcessId);shellPids=@($newShells.ProcessId);clients=@($clients | Select-Object ProcessId,ParentProcessId,ExecutablePath);windows=$windows;visibleClassicConsoleVerified=($classic.Count -gt 0);serverAttachmentVerified=$false}
$log=Join-Path $PSScriptRoot ('console-comparison-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.jsonl')
$report | ConvertTo-Json -Depth 6 -Compress | Set-Content -LiteralPath $log
$report | ConvertTo-Json -Depth 6 -Compress | Write-Output
if(-not $classic.Count){throw 'The client exists, but a visible classic-console window could not be verified. Do not claim the host comparison is active.'}
Write-Output 'CLASSIC_CONSOLE_CLIENT_VERIFIED. This verifies the process and visible host, not server attachment, symptom resolution, or comparison outcome.'
