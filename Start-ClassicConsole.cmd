@echo off
rem Controlled comparison only. Does not alter the Windows default terminal.
rem Existing terminal windows and agent sessions are left running.
start "Classic console input comparison" /D "%USERPROFILE%" "%SystemRoot%\System32\conhost.exe" "%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NoExit
