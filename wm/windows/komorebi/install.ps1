#requires -Version 5.1
<#
    Idempotent Windows window-manager restore script.

    Canonical config location is selected by the KOMOREBI_CONFIG_HOME user
    environment variable, which komorebi 0.1.41 reads directly (verified with
    `komorebic check` and `komorebic configuration`). Source-of-truth config
    files live beside this script in wm/windows/komorebi in the repo.

    Safe to re-run: installs only what is missing, overwrites configs from the
    repo copy, and starts komorebi only if it is not already running.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoConfigDir = if (Test-Path -LiteralPath (Join-Path $scriptDir 'komorebi.json')) {
    $scriptDir
} else {
    $PSScriptRoot
}

$configHome = [Environment]::GetEnvironmentVariable('KOMOREBI_CONFIG_HOME', 'User')
if ([string]::IsNullOrWhiteSpace($configHome)) {
    $configHome = Join-Path $env:USERPROFILE '.config\komorebi'
    [Environment]::SetEnvironmentVariable('KOMOREBI_CONFIG_HOME', $configHome, 'User')
    $env:KOMOREBI_CONFIG_HOME = $configHome
    Write-Host "Set KOMOREBI_CONFIG_HOME (User) to $configHome"
}

$komorebiDir = $configHome
$whkdDir = Split-Path -Parent $configHome

New-Item -ItemType Directory -Force -Path $komorebiDir | Out-Null
New-Item -ItemType Directory -Force -Path $whkdDir | Out-Null

function Assert-Command {
    param([Parameter(Mandatory = $true)][string]$Name)
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "Required command not found on PATH: $Name"
    }
}

Assert-Command 'scoop'
Assert-Command 'komorebic'

if (-not (Get-Command 'whkd' -ErrorAction SilentlyContinue)) {
    Write-Host 'Installing whkd with scoop...'
    scoop install whkd
} else {
    Write-Host 'whkd already installed; skipping scoop install.'
}

$komorebiSource = Join-Path $repoConfigDir 'komorebi.json'
$whkdSource = Join-Path $repoConfigDir 'whkdrc'
foreach ($source in @($komorebiSource, $whkdSource)) {
    if (-not (Test-Path -LiteralPath $source)) {
        throw "Missing source config: $source"
    }
}

Copy-Item -LiteralPath $komorebiSource -Destination (Join-Path $komorebiDir 'komorebi.json') -Force
Copy-Item -LiteralPath $whkdSource -Destination (Join-Path $whkdDir 'whkdrc') -Force
Write-Host "Installed komorebi.json to $komorebiDir"
Write-Host "Installed whkdrc to $whkdDir"

komorebic enable-autostart --config (Join-Path $komorebiDir 'komorebi.json') --whkd
Write-Host 'Enabled komorebi + whkd autostart.'

if (-not (Get-Process -Name 'komorebi' -ErrorAction SilentlyContinue)) {
    komorebic start --config (Join-Path $komorebiDir 'komorebi.json') --whkd
    Write-Host 'Started komorebi and whkd.'
} else {
    Write-Host 'komorebi already running; leaving it in place.'
}

komorebic check
Write-Host 'komorebi restore complete.'
