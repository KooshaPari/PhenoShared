@echo off
set BASE_DIR=G:\Cline\Cline\MCP
echo Base directory set to: %BASE_DIR%

REM Function to check directory existence and run command
:RunCommandInDir
set "PROJ_PATH=%~1"
set "COMMAND_TO_RUN=%~2"
set "ERROR_MSG=%~3"

echo.
echo --- Processing: %PROJ_PATH% ---
if not exist "%PROJ_PATH%" (
    echo WARNING: Directory not found: %PROJ_PATH%. Skipping.
    goto :eof
)

echo Running command: %COMMAND_TO_RUN%
pushd "%PROJ_PATH%" || (
    echo ERROR: Failed to change directory to %PROJ_PATH%. Skipping.
    goto :eof
)

call %COMMAND_TO_RUN%
if errorlevel 1 (
    echo ERROR: %ERROR_MSG% in %PROJ_PATH%
    popd
    exit /b 1
)

popd
echo Successfully executed command in %PROJ_PATH%.
goto :eof
REM End of Function

REM Function for Python installs (checks requirements.txt first, then pyproject.toml)
:RunPythonInstallInDir
set "PROJ_PATH=%~1"
set "ERROR_MSG=%~2"

echo.
echo --- Processing Python install: %PROJ_PATH% ---
if not exist "%PROJ_PATH%" (
    echo WARNING: Directory not found: %PROJ_PATH%. Skipping.
    goto :eof
)

pushd "%PROJ_PATH%" || (
    echo ERROR: Failed to change directory to %PROJ_PATH%. Skipping.
    goto :eof
)

if exist "requirements.txt" (
    echo Found requirements.txt, running: uv pip install -r requirements.txt
    call uv pip install -r requirements.txt
) else (
    echo No requirements.txt found, trying: uv pip install .
    call uv pip install .
)

if errorlevel 1 (
    echo ERROR: %ERROR_MSG% in %PROJ_PATH%
    popd
    exit /b 1
)

popd
echo Successfully installed Python dependencies in %PROJ_PATH%.
goto :eof
REM End of Function


REM --- NPM Installs ---
echo.
echo === Installing Node.js dependencies ===
call :RunCommandInDir "%BASE_DIR%\sleep-mcp" "npm install" "Failed npm install"
call :RunCommandInDir "%BASE_DIR%\Software-planning-mcp" "npm install" "Failed npm install"
call :RunCommandInDir "%BASE_DIR%\servers\mcp-server-raygun" "npm install" "Failed npm install"
REM call :RunCommandInDir "%BASE_DIR%\postman-mcp-server" "npm install" "Failed npm install" REM Assuming path needs correction or doesn't exist based on list_files
REM call :RunCommandInDir "%BASE_DIR%\website-downloader" "npm install" "Failed npm install" REM Assuming path needs correction or doesn't exist based on list_files
REM call :RunCommandInDir "%BASE_DIR%\serveMyAPI" "npm install" "Failed npm install" REM Assuming path needs correction or doesn't exist based on list_files
REM call :RunCommandInDir "%BASE_DIR%\temp-PRODVERCEL\mcp_official-2" "npm install" "Failed npm install" REM Assuming path needs correction or doesn't exist based on list_files
call :RunCommandInDir "%BASE_DIR%\octomind-mcp" "npm install" "Failed npm install"
call :RunCommandInDir "%BASE_DIR%\claude-debugs-for-you" "npm install" "Failed npm install"
call :RunCommandInDir "%BASE_DIR%\mcp-image-compression" "npm install" "Failed npm install"
call :RunCommandInDir "%BASE_DIR%\FileScopeMCP" "npm install" "Failed npm install"
call :RunCommandInDir "%BASE_DIR%\firebase-mcp" "npm install" "Failed npm install"
call :RunCommandInDir "%BASE_DIR%\pydantic-ai\mcp-run-python" "npm install" "Failed npm install"
call :RunCommandInDir "%BASE_DIR%\pipedream\modelcontextprotocol" "npm install" "Failed npm install"
call :RunCommandInDir "%BASE_DIR%\mcp-server-browserbase\stagehand\browserbase" "npm install" "Failed npm install"
call :RunCommandInDir "%BASE_DIR%\mcp-server-browserbase\stagehand" "npm install" "Failed npm install"

REM --- Python Installs (UV) ---
echo.
echo === Installing Python dependencies ===
REM call :RunPythonInstallInDir "%BASE_DIR%\manus-mcp" "Failed uv pip install" REM Assuming path needs correction or doesn't exist based on list_files
call :RunPythonInstallInDir "%BASE_DIR%\cognee\cognee-mcp" "Failed uv pip install"
REM call :RunPythonInstallInDir "%BASE_DIR%\mcp-server-sql-analyzer" "Failed uv pip install" REM Assuming path needs correction or doesn't exist based on list_files
REM call :RunPythonInstallInDir "%BASE_DIR%\omniparser-autogui-mcp" "Failed uv pip install" REM Assuming path needs correction or doesn't exist based on list_files
call :RunPythonInstallInDir "%BASE_DIR%\droidmind" "Failed uv pip install"
call :RunPythonInstallInDir "%BASE_DIR%\mcp-browser-use" "Failed uv pip install"

REM Install supabase package directly
echo.
echo Installing supabase-mcp-server package globally via uv...
call uv pip install supabase-mcp-server
if errorlevel 1 (
    echo ERROR: Failed installing supabase-mcp-server package
    exit /b 1
)
echo Successfully installed supabase-mcp-server.

REM --- Go Builds ---
echo.
echo === Building Go projects ===
REM call :RunCommandInDir "%BASE_DIR%\godoc-mcp" "go build" "Failed go build" REM Assuming path needs correction or doesn't exist based on list_files
call :RunCommandInDir "%BASE_DIR%\mcp-link" "go build" "Failed go build"

REM --- Gradle Build ---
echo.
echo === Building Gradle project ===
call :RunCommandInDir "%BASE_DIR%\gradle-mcp-server" "gradle build" "Failed gradle build"

echo.
echo === Batch installation script finished ===
echo Please check the output above for any WARNINGS or ERRORS.

exit /b 0
