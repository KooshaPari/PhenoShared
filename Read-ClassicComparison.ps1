param(
 [Parameter(Mandatory=$true)][uint32]$TargetPid,
 [Parameter(Mandatory=$true)][ValidatePattern('^session_[A-Za-z0-9_]+$')][string]$SessionId,
 [string]$ReportPath=(Join-Path $PSScriptRoot ('classic-read-'+[guid]::NewGuid().ToString('N')+'.jsonl'))
)
$ErrorActionPreference='Stop'
if([IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($ReportPath)) -ne [IO.Path]::GetFullPath($PSScriptRoot)){throw 'Reports must stay in the local diagnostics directory.'}
if(Test-Path -LiteralPath $ReportPath){throw 'Refusing to overwrite an existing report.'}
$target=Get-Process -Id $TargetPid -ErrorAction Stop
if($target.ProcessName -notin @('powershell','jcode')){throw 'Only the explicitly created comparison shell or client may be inspected.'}
$identity=Get-CimInstance Win32_Process -Filter "ProcessId=$TargetPid"
if($identity.CommandLine -notmatch [regex]::Escape($SessionId)){throw 'The target does not identify the intended session.'}
if($target.ProcessName -eq 'powershell' -and $identity.CommandLine -notlike '*ClassicSessionEntry.ps1*'){throw 'The target is not the created comparison shell.'}
Write-Output "Reading visible buffer from comparison console PID $TargetPid without writing console input or output."
Add-Type @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class ReadOnlyClassicConsole {
 [StructLayout(LayoutKind.Sequential)] public struct COORD {public short X,Y;}
 [StructLayout(LayoutKind.Sequential)] public struct RECT {public short L,T,R,B;}
 [StructLayout(LayoutKind.Sequential)] public struct INFO {public COORD size,cursor; public ushort attributes; public RECT window; public COORD maximum;}
 public class Result {public string text; public uint inputMode,outputMode; public uint[] processes; public int width,height;}
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool AttachConsole(uint pid);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool FreeConsole();
 [DllImport("kernel32.dll")] static extern IntPtr GetStdHandle(int id);
 [DllImport("kernel32.dll")] static extern bool SetStdHandle(int id,IntPtr h);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr CreateFile(string name,uint access,uint share,IntPtr security,uint creation,uint flags,IntPtr template);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool GetConsoleScreenBufferInfo(IntPtr h,out INFO info);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool ReadConsoleOutputCharacter(IntPtr h,StringBuilder text,uint count,COORD start,out uint read);
 [DllImport("kernel32.dll")] static extern bool GetConsoleMode(IntPtr h,out uint mode);
 [DllImport("kernel32.dll")] static extern uint GetConsoleProcessList(uint[] pids,uint count);
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
 public static Result Read(uint pid) {
  IntPtr oldIn=GetStdHandle(-10),oldOut=GetStdHandle(-11),oldErr=GetStdHandle(-12);
  IntPtr output=new IntPtr(-1),input=new IntPtr(-1); bool attached=false;
  try {
   FreeConsole();
   if(!AttachConsole(pid)) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error(),"Cannot attach read-only probe");
   attached=true;
   output=CreateFile("CONOUT$",0x80000000,3,IntPtr.Zero,3,0,IntPtr.Zero);
   if(output==new IntPtr(-1)) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error(),"Cannot open console output for reading");
   INFO info;if(!GetConsoleScreenBufferInfo(output,out info)) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
   int width=info.window.R-info.window.L+1,height=info.window.B-info.window.T+1;
   if(width<1||height<1||width>1024||height>200) throw new Exception("Unexpected console dimensions");
   var rows=new StringBuilder();
   for(int y=info.window.T;y<=info.window.B;y++){
    var row=new StringBuilder(width);uint read;
    if(!ReadConsoleOutputCharacter(output,row,(uint)width,new COORD{X=info.window.L,Y=(short)y},out read)) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
    rows.AppendLine(row.ToString().TrimEnd());
   }
   uint outMode=0,inMode=0;GetConsoleMode(output,out outMode);
   input=CreateFile("CONIN$",0x80000000,3,IntPtr.Zero,3,0,IntPtr.Zero);
   if(input!=new IntPtr(-1)) GetConsoleMode(input,out inMode);
   var processes=new uint[64];uint n=GetConsoleProcessList(processes,64);if(n>64)n=64;Array.Resize(ref processes,(int)n);
   return new Result{text=rows.ToString(),inputMode=inMode,outputMode=outMode,processes=processes,width=width,height=height};
  } finally {
   if(output!=new IntPtr(-1))CloseHandle(output);if(input!=new IntPtr(-1))CloseHandle(input);
   if(attached)FreeConsole();
   SetStdHandle(-10,oldIn);SetStdHandle(-11,oldOut);SetStdHandle(-12,oldErr);
  }
 }
}
'@
$result=[ReadOnlyClassicConsole]::Read($TargetPid)
$expected=@('The corrected launch','The mouse issue','automatic monitoring','classic-console','this conversation','GitHub','session_jaguar','jaguar')
$matched=@($expected | Where-Object {$result.text -match [regex]::Escape($_)})
$lines=@($result.text -split '\r?\n' | Where-Object {$_ -match 'session|jaguar|attach|connect|resume|classic|already|error|busy|server|mouse|GitHub|corrected launch'} | Select-Object -First 18 | ForEach-Object {$clean=$_ -replace '(gh[pousr]_[A-Za-z0-9_]+|github_pat_[A-Za-z0-9_]+|sk-[A-Za-z0-9_-]+)','[REDACTED]';$clean.Substring(0,[Math]::Min(220,$clean.Length))})
$report=[ordered]@{time=(Get-Date -Format o);targetPid=$TargetPid;consoleProcessIds=$result.processes;width=$result.width;height=$result.height;inputMode=$result.inputMode;outputMode=$result.outputMode;quickEditEnabled=(($result.inputMode -band 64) -ne 0);mouseInputEnabled=(($result.inputMode -band 16) -ne 0);currentIntentVisible=($result.text -match 'Intent\s+clear:.*Eliminate\s+repeated\s+GitHub');sessionLabelVisible=($result.text -match '\bjaguar\b');matchedKnownPhrases=$matched;relevantVisibleLines=$lines;inputInjected=$false;targetConsoleModified=$false}
$json=$report | ConvertTo-Json -Depth 5 -Compress
[IO.File]::WriteAllText($ReportPath,$json,(New-Object Text.UTF8Encoding($false)))
Write-Output ('REPORT_SAVED '+$ReportPath)
