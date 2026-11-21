@echo off
rem Launch the tray in a clean interactive context (used by the diagnostic scheduled task).
setlocal
cd /d "C:\Users\koosh\CodeProjects\ocgo"
del /q tray-schtasks.log 2>nul
start "" /b ocgo-tray.exe --refresh 5m >> tray-schtasks.log 2>&1
endlocal
