@echo off
setlocal enabledelayedexpansion

set BASE_DIR=G:\Cline\Cline\MCP
echo Base directory set to: %BASE_DIR%

REM Function to check directory existence and run command
:RunCommand
set PROJ_PATH=%1
set COMMAND=%~2
set ERROR_MSG=%~3

echo Checking directory: %PROJ_PATH%
if not exist "%PROJ_PATH%" (
    echo WARNING: Directory not found: %PROJ_PATH%. Skipping.
    goto :eof
)

echo Running command in %PROJ_PATH%: %COMMAND%
