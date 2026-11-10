$env:CARGO_HOME = 'E:\Dev\.cargo'
$env:CARGO_TARGET_DIR = 'E:\civis-target'
Set-Location 'C:\Users\koosh\.claude\lanes\substrate-feat-cloud-dispatch'

$outputFile = Join-Path (Get-Location) 'build_output.txt'

# Write informational header
"Starting cargo check at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" | Out-File -FilePath $outputFile -Encoding utf8
"CARGO_HOME=$env:CARGO_HOME" | Out-File -FilePath $outputFile -Encoding utf8 -Append
"CARGO_TARGET_DIR=$env:CARGO_TARGET_DIR" | Out-File -FilePath $outputFile -Encoding utf8 -Append
"" | Out-File -FilePath $outputFile -Encoding utf8 -Append

# Run cargo check and capture output
$result = cargo check -p substrate-core -p cloud-cursor -p cloud-kilo -p cloud-codex -p cloud-dispatch-conformance -p driver-cli 2>&1

# Write output to file
$result | Out-File -FilePath $outputFile -Encoding utf8 -Append

# Write exit code and finish time
"" | Out-File -FilePath $outputFile -Encoding utf8 -Append
"EXIT_CODE=$LASTEXITCODE" | Out-File -FilePath $outputFile -Encoding utf8 -Append
"FINISHED_AT=$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" | Out-File -FilePath $outputFile -Encoding utf8 -Append
