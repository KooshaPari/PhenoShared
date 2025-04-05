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
pushd "%PROJ_PATH%"
if errorlevel 1 (
    echo ERROR: Failed to change directory to %PROJ_PATH%. Skipping.
    goto :eof
)

%COMMAND%
if errorlevel 1 (
    echo ERROR: %ERROR_MSG% in %PROJ_PATH%
    popd
    exit /b 1
)

popd
echo Successfully executed command in %PROJ_PATH%.
goto :eof
REM End of Function

REM --- NPM Installs ---
echo.
echo === Installing Node.js dependencies ===

call :RunCommand "%BASE_DIR%\sleep-mcp" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\Software-planning-mcp" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\servers\mcp-server-raygun" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\postman-mcp-server" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\website-downloader" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\serveMyAPI" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\temp-PRODVERCEL\mcp_official-2" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\octomind-mcp" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\claude-debugs-for-you" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\mcp-image-compression" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\FileScopeMCP" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\firebase-mcp" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\pydantic-ai\mcp-run-python" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\pipedream\modelcontextprotocol" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\mcp-server-browserbase\stagehand\browserbase" "npm install" "Failed npm install"
call :RunCommand "%BASE_DIR%\mcp-server-browserbase\stagehand" "npm install" "Failed npm install"

REM --- Python Installs (UV) ---
echo.
echo === Installing Python dependencies ===

REM Function for Python installs (checks requirements.txt first, then pyproject.toml)
:RunPythonInstall
set PROJ_PATH=%1
set ERROR_MSG=%~2

