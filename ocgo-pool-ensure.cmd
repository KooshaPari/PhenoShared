@echo off
rem Idempotent: start the key pool only if nothing is listening on 8791.
rem Safe to call from a scheduled task, a shortcut, or before jcode/kcode.
setlocal
set "PORT=8791"
set "DIR=C:\Users\koosh\CodeProjects\ocgo-pool"
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul 2>nul
if not errorlevel 1 (
  echo ocgo-pool: already listening on %PORT%
  exit /b 0
)
echo ocgo-pool: starting on %PORT%
start "" /b pythonw "%DIR%\ocgo_pool.py" --log "%DIR%\pool.log" --luna
endlocal
exit /b 0
