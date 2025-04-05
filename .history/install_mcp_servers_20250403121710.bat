@echo off
set BASE_DIR=G:\Cline\Cline\MCP
echo Base directory set to: %BASE_DIR%

REM --- NPM Installs ---
echo.
echo === Installing Node.js dependencies ===

echo --- Processing: %BASE_DIR%\sleep-mcp ---
if exist "%BASE_DIR%\sleep-mcp" (
    pushd "%BASE_DIR%\sleep-mcp" && (
        echo Running: npm install
        npm install || (echo ERROR: Failed npm install in %BASE_DIR%\sleep-mcp && popd && exit /b 1)
        popd
        echo Successfully installed npm dependencies in %BASE_DIR%\sleep-mcp.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\sleep-mcp. Skipping. )

echo --- Processing: %BASE_DIR%\Software-planning-mcp ---
if exist "%BASE_DIR%\Software-planning-mcp" (
    pushd "%BASE_DIR%\Software-planning-mcp" && (
        echo Running: npm install
        npm install || (echo ERROR: Failed npm install in %BASE_DIR%\Software-planning-mcp && popd && exit /b 1)
        popd
        echo Successfully installed npm dependencies in %BASE_DIR%\Software-planning-mcp.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\Software-planning-mcp. Skipping. )

echo --- Processing: %BASE_DIR%\servers\mcp-server-raygun ---
if exist "%BASE_DIR%\servers\mcp-server-raygun" (
    pushd "%BASE_DIR%\servers\mcp-server-raygun" && (
        echo Running: npm install
        npm install || (echo ERROR: Failed npm install in %BASE_DIR%\servers\mcp-server-raygun && popd && exit /b 1)
        popd
        echo Successfully installed npm dependencies in %BASE_DIR%\servers\mcp-server-raygun.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\servers\mcp-server-raygun. Skipping. )

REM Add other NPM installs similarly...
echo --- Processing: %BASE_DIR%\octomind-mcp ---
if exist "%BASE_DIR%\octomind-mcp" (
    pushd "%BASE_DIR%\octomind-mcp" && (
        echo Running: npm install
        npm install || (echo ERROR: Failed npm install in %BASE_DIR%\octomind-mcp && popd && exit /b 1)
        popd
        echo Successfully installed npm dependencies in %BASE_DIR%\octomind-mcp.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\octomind-mcp. Skipping. )

echo --- Processing: %BASE_DIR%\claude-debugs-for-you ---
if exist "%BASE_DIR%\claude-debugs-for-you" (
    pushd "%BASE_DIR%\claude-debugs-for-you" && (
        echo Running: npm install
        npm install || (echo ERROR: Failed npm install in %BASE_DIR%\claude-debugs-for-you && popd && exit /b 1)
        popd
        echo Successfully installed npm dependencies in %BASE_DIR%\claude-debugs-for-you.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\claude-debugs-for-you. Skipping. )

echo --- Processing: %BASE_DIR%\mcp-image-compression ---
if exist "%BASE_DIR%\mcp-image-compression" (
    pushd "%BASE_DIR%\mcp-image-compression" && (
        echo Running: npm install
        npm install || (echo ERROR: Failed npm install in %BASE_DIR%\mcp-image-compression && popd && exit /b 1)
        popd
        echo Successfully installed npm dependencies in %BASE_DIR%\mcp-image-compression.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\mcp-image-compression. Skipping. )

echo --- Processing: %BASE_DIR%\FileScopeMCP ---
if exist "%BASE_DIR%\FileScopeMCP" (
    pushd "%BASE_DIR%\FileScopeMCP" && (
        echo Running: npm install
        npm install || (echo ERROR: Failed npm install in %BASE_DIR%\FileScopeMCP && popd && exit /b 1)
        popd
        echo Successfully installed npm dependencies in %BASE_DIR%\FileScopeMCP.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\FileScopeMCP. Skipping. )

echo --- Processing: %BASE_DIR%\firebase-mcp ---
if exist "%BASE_DIR%\firebase-mcp" (
    pushd "%BASE_DIR%\firebase-mcp" && (
        echo Running: npm install
        npm install || (echo ERROR: Failed npm install in %BASE_DIR%\firebase-mcp && popd && exit /b 1)
        popd
        echo Successfully installed npm dependencies in %BASE_DIR%\firebase-mcp.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\firebase-mcp. Skipping. )

echo --- Processing: %BASE_DIR%\pydantic-ai\mcp-run-python ---
if exist "%BASE_DIR%\pydantic-ai\mcp-run-python" (
    pushd "%BASE_DIR%\pydantic-ai\mcp-run-python" && (
        echo Running: npm install
        npm install || (echo ERROR: Failed npm install in %BASE_DIR%\pydantic-ai\mcp-run-python && popd && exit /b 1)
        popd
        echo Successfully installed npm dependencies in %BASE_DIR%\pydantic-ai\mcp-run-python.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\pydantic-ai\mcp-run-python. Skipping. )

echo --- Processing: %BASE_DIR%\pipedream\modelcontextprotocol ---
if exist "%BASE_DIR%\pipedream\modelcontextprotocol" (
    pushd "%BASE_DIR%\pipedream\modelcontextprotocol" && (
        echo Running: npm install
        npm install || (echo ERROR: Failed npm install in %BASE_DIR%\pipedream\modelcontextprotocol && popd && exit /b 1)
        popd
        echo Successfully installed npm dependencies in %BASE_DIR%\pipedream\modelcontextprotocol.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\pipedream\modelcontextprotocol. Skipping. )

echo --- Processing: %BASE_DIR%\mcp-server-browserbase\stagehand\browserbase ---
if exist "%BASE_DIR%\mcp-server-browserbase\stagehand\browserbase" (
    pushd "%BASE_DIR%\mcp-server-browserbase\stagehand\browserbase" && (
        echo Running: npm install
        npm install || (echo ERROR: Failed npm install in %BASE_DIR%\mcp-server-browserbase\stagehand\browserbase && popd && exit /b 1)
        popd
        echo Successfully installed npm dependencies in %BASE_DIR%\mcp-server-browserbase\stagehand\browserbase.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\mcp-server-browserbase\stagehand\browserbase. Skipping. )

echo --- Processing: %BASE_DIR%\mcp-server-browserbase\stagehand ---
if exist "%BASE_DIR%\mcp-server-browserbase\stagehand" (
    pushd "%BASE_DIR%\mcp-server-browserbase\stagehand" && (
        echo Running: npm install
        npm install || (echo ERROR: Failed npm install in %BASE_DIR%\mcp-server-browserbase\stagehand && popd && exit /b 1)
        popd
        echo Successfully installed npm dependencies in %BASE_DIR%\mcp-server-browserbase\stagehand.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\mcp-server-browserbase\stagehand. Skipping. )


REM --- Python Installs (UV) ---
echo.
echo === Installing Python dependencies ===

echo --- Processing Python install: %BASE_DIR%\cognee\cognee-mcp ---
if exist "%BASE_DIR%\cognee\cognee-mcp" (
    pushd "%BASE_DIR%\cognee\cognee-mcp" && (
        if exist "requirements.txt" (
            echo Found requirements.txt, running: uv pip install -r requirements.txt
            uv pip install -r requirements.txt || (echo ERROR: Failed uv pip install in %BASE_DIR%\cognee\cognee-mcp && popd && exit /b 1)
        ) else (
            echo No requirements.txt found, trying: uv pip install .
            uv pip install . || (echo ERROR: Failed uv pip install in %BASE_DIR%\cognee\cognee-mcp && popd && exit /b 1)
        )
        popd
        echo Successfully installed Python dependencies in %BASE_DIR%\cognee\cognee-mcp.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\cognee\cognee-mcp. Skipping. )

echo --- Processing Python install: %BASE_DIR%\droidmind ---
if exist "%BASE_DIR%\droidmind" (
    pushd "%BASE_DIR%\droidmind" && (
        if exist "requirements.txt" (
            echo Found requirements.txt, running: uv pip install -r requirements.txt
            uv pip install -r requirements.txt || (echo ERROR: Failed uv pip install in %BASE_DIR%\droidmind && popd && exit /b 1)
        ) else (
            echo No requirements.txt found, trying: uv pip install .
            uv pip install . || (echo ERROR: Failed uv pip install in %BASE_DIR%\droidmind && popd && exit /b 1)
        )
        popd
        echo Successfully installed Python dependencies in %BASE_DIR%\droidmind.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\droidmind. Skipping. )

echo --- Processing Python install: %BASE_DIR%\mcp-browser-use ---
if exist "%BASE_DIR%\mcp-browser-use" (
    pushd "%BASE_DIR%\mcp-browser-use" && (
        if exist "requirements.txt" (
            echo Found requirements.txt, running: uv pip install -r requirements.txt
            uv pip install -r requirements.txt || (echo ERROR: Failed uv pip install in %BASE_DIR%\mcp-browser-use && popd && exit /b 1)
        ) else (
            echo No requirements.txt found, trying: uv pip install .
            uv pip install . || (echo ERROR: Failed uv pip install in %BASE_DIR%\mcp-browser-use && popd && exit /b 1)
        )
        popd
        echo Successfully installed Python dependencies in %BASE_DIR%\mcp-browser-use.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\mcp-browser-use. Skipping. )


REM Install supabase package directly
echo.
echo Installing supabase-mcp-server package globally via uv...
uv pip install supabase-mcp-server
if errorlevel 1 (
    echo ERROR: Failed installing supabase-mcp-server package
    exit /b 1
)
echo Successfully installed supabase-mcp-server.

REM --- Go Builds ---
echo.
echo === Building Go projects ===

echo --- Processing: %BASE_DIR%\mcp-link ---
if exist "%BASE_DIR%\mcp-link" (
    pushd "%BASE_DIR%\mcp-link" && (
        echo Running: go build
        go build || (echo ERROR: Failed go build in %BASE_DIR%\mcp-link && popd && exit /b 1)
        popd
        echo Successfully built Go project in %BASE_DIR%\mcp-link.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\mcp-link. Skipping. )

REM --- Gradle Build ---
echo.
echo === Building Gradle project ===

echo --- Processing: %BASE_DIR%\gradle-mcp-server ---
if exist "%BASE_DIR%\gradle-mcp-server" (
    pushd "%BASE_DIR%\gradle-mcp-server" && (
        echo Running: gradle build
        gradle build || (echo ERROR: Failed gradle build in %BASE_DIR%\gradle-mcp-server && popd && exit /b 1)
        popd
        echo Successfully built Gradle project in %BASE_DIR%\gradle-mcp-server.
    )
) else ( echo WARNING: Directory not found: %BASE_DIR%\gradle-mcp-server. Skipping. )


echo.
echo === Batch installation script finished ===
echo Please check the output above for any WARNINGS or ERRORS.

exit /b 0
