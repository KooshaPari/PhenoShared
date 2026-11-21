@echo off
setlocal EnableDelayedExpansion
REM ===========================================================================
REM  run.cmd -- full decimation-LOD proof run
REM
REM    run.cmd                                    synthetic Suzanne ~500k tris
REM    run.cmd E:\path\to\model.glb               real asset
REM    run.cmd E:\path\to\model.glb mytag         real asset, custom out dir
REM    run.cmd E:\path\to\model.glb mytag fast    fewer targets / cheaper bake
REM
REM  Outputs: out\<tag>\lod_<T>\  out\<tag>\renders\  out\<tag>\metrics.json
REM           out\<tag>\contact_sheet.png
REM ===========================================================================

set "ROOT=%~dp0.."
pushd "%ROOT%"
set "ROOT=%CD%"
popd

set "BLENDER=C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
set "VPY=%ROOT%\pipeline\venv\Scripts\python.exe"

if not exist "%BLENDER%" (
  echo FATAL: Blender not found at "%BLENDER%"
  exit /b 2
)
if not exist "%VPY%" (
  echo FATAL: venv python not found at "%VPY%"
  echo        create it with: py -3 -m venv pipeline\venv ^&^& pipeline\venv\Scripts\pip install numpy pillow
  exit /b 2
)

set "INPUT=%~1"
if "%INPUT%"=="" set "INPUT=synthetic"
set "TAG=%~2"
if "%TAG%"=="" (
  if /i "%INPUT%"=="synthetic" (
    set "TAG=synthetic"
  ) else (
    for %%F in ("%INPUT%") do set "TAG=%%~nF"
  )
)
set "MODE=%~3"

set "TARGETS=10000,5000,2000,1000,500"
set "TEX=2048"
set "BIGTEX=4096"
set "SAMPLES=96"
set "AO=48"
set "DIFF=8"
set "RES=1280x720"

if /i "%MODE%"=="fast" (
  set "TARGETS=10000,2000,500"
  set "TEX=1024"
  set "BIGTEX=2048"
  set "SAMPLES=32"
  set "AO=16"
  set "DIFF=4"
)

if not exist "%ROOT%\out\%TAG%" mkdir "%ROOT%\out\%TAG%" >nul 2>&1
if not exist "%ROOT%\logs" mkdir "%ROOT%\logs" >nul 2>&1

set "LOG=%ROOT%\logs\%TAG%.log"

echo ============================================================
echo  dlod  input=%INPUT%  tag=%TAG%  mode=%MODE%
echo  targets=%TARGETS% tex=%TEX%/%BIGTEX% res=%RES% samples=%SAMPLES%
echo  log=%LOG%
echo ============================================================

set "T0=%TIME%"
"%BLENDER%" -b --factory-startup -P "%ROOT%\pipeline\dlod.py" -- ^
  --input "%INPUT%" --tag "%TAG%" --targets %TARGETS% ^
  --tex %TEX% --bigtex %BIGTEX% --res %RES% ^
  --render-samples %SAMPLES% --samples-ao %AO% --samples-diffuse %DIFF% ^
  > "%LOG%" 2>&1
set "RC=%ERRORLEVEL%"
findstr /C:"DLOD_OK" "%LOG%" >nul
if errorlevel 1 (
  echo BLENDER STAGE FAILED rc=%RC% -- see "%LOG%"
  type "%LOG%"
  exit /b 3
)
echo blender stage ok

"%VPY%" "%ROOT%\pipeline\metrics.py" --tag "%TAG%" >> "%LOG%" 2>&1
set "RC2=%ERRORLEVEL%"
if not "%RC2%"=="0" (
  echo METRICS STAGE FAILED rc=%RC2% -- see "%LOG%"
  type "%LOG%"
  exit /b 4
)

echo.
findstr /C:"==" /C:"LOD" /C:"HIGH" /C:"wrote" /C:"METRICS_OK" "%LOG%"
echo.
echo DONE. Artifacts under "%ROOT%\out\%TAG%"
exit /b 0
