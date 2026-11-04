$ErrorActionPreference = 'Continue'
Write-Output '--- Authentication environment overrides (names only) ---'
Get-ChildItem Env: | Where-Object { $_.Name -match '^(GH_|GITHUB_|GIT_|GCM_|HOME$|USERPROFILE$|XDG_CONFIG_HOME$)' } | Select-Object Name
Write-Output '--- Credential process ancestry ---'
$all = @(Get-CimInstance Win32_Process)
foreach ($proc in @($all | Where-Object {$_.Name -eq 'git-credential-manager.exe'})) {
 $cur = $proc
 for ($i=0; $i -lt 6 -and $cur; $i++) {
  $command = $cur.CommandLine -replace '(gh[pousr]_[A-Za-z0-9_]+|github_pat_[A-Za-z0-9_]+)', '[REDACTED]' -replace '(https?://)[^/\s@]+@', '$1[REDACTED]@'
  [pscustomobject]@{Name=$cur.Name;PID=$cur.ProcessId;Parent=$cur.ParentProcessId;Created=$cur.CreationDate;Command=$command} | Format-List
  $parentId = $cur.ParentProcessId
  $cur = $all | Where-Object {$_.ProcessId -eq $parentId} | Select-Object -First 1
 }
}
Write-Output '--- Mouse settings ---'
Get-ItemProperty 'HKCU:\Control Panel\Mouse' | Select-Object MouseSensitivity,MouseSpeed,SwapMouseButtons,MouseTrails,MouseHoverTime
Write-Output '--- Mouse devices ---'
Get-CimInstance Win32_PointingDevice | Select-Object Name,Manufacturer,Status,PNPDeviceID | Format-List
Write-Output '--- Recent relevant application failures ---'
Get-WinEvent -FilterHashtable @{LogName='Application';StartTime=(Get-Date).AddDays(-2);Id=1000,1001,1002} -MaxEvents 60 -ErrorAction SilentlyContinue | Where-Object {$_.Message -match 'dwm|explorer|NVIDIA|PowerToys|Logi|parsec|credential|ShellExperience'} | Select-Object TimeCreated,Id,@{n='Message';e={$_.Message.Substring(0,[Math]::Min(1800,$_.Message.Length))}} | Format-List
Write-Output '--- GitHub identity and accessible owned repositories ---'
gh api user --jq .login
gh api 'user/repos?affiliation=owner&per_page=5&sort=pushed' --jq '.[] | {full_name,private,permissions}'
Write-Output '--- Noninteractive Git transport test ---'
$env:GIT_TERMINAL_PROMPT='0'
$env:GCM_INTERACTIVE='never'
git -c credential.interactive=false -c http.connectTimeout=10 -c http.lowSpeedLimit=1 -c http.lowSpeedTime=20 ls-remote https://github.com/KooshaPari/jcode.git HEAD
Write-Output "Git transport exit code: $LASTEXITCODE"
