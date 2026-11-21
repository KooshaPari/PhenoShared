@echo off
rem Start the OpenCode Go key-pool proxy on 127.0.0.1:8787.
rem Logs go to pool.log next to this script; close the window to stop it.
chcp 65001 >nul
setlocal
set "S=%~dp0ocgo_pool.py"
where python >nul 2>nul
if errorlevel 1 (py "%S%" --log "%~dp0pool.log" %*) else (python "%S%" --log "%~dp0pool.log" %*)
endlocal
