@echo off
chkdsk E: /f /x >> C:\Users\koosh\chkdsk-E.log 2>&1
echo EXITCODE=%ERRORLEVEL% >> C:\Users\koosh\chkdsk-E.log
