$ErrorActionPreference='SilentlyContinue'
"=== Sample disk Event 7 (bad block) ==="
Get-WinEvent -FilterHashtable @{LogName='System'; Id=7; StartTime=(Get-Date).AddDays(-2)} -MaxEvents 4 |
  ForEach-Object { "[{0}] {1}" -f $_.TimeCreated, (($_.Message -split "`r?`n")[0..2] -join ' | ') }
""
"=== Disk Event 7 by device (last 7d) ==="
Get-WinEvent -FilterHashtable @{LogName='System'; Id=7; StartTime=(Get-Date).AddDays(-7)} -MaxEvents 4000 |
  ForEach-Object { if ($_.Message -match '(Harddisk\d+|disk\d+|volume\d+|Device\\Harddisk\d+\\DR\d+)') { $matches[1] } else { 'unparsed' } } |
  Group-Object | Sort-Object Count -Descending | Select-Object Count,Name | Format-Table -AutoSize | Out-String -Width 60
""
"=== Ntfs 55 / 98 / disk 51 / 153 samples ==="
Get-WinEvent -FilterHashtable @{LogName='System'; Id=55,98,51,153,129,157; StartTime=(Get-Date).AddDays(-7)} -MaxEvents 8 |
  ForEach-Object { "[{0}] id={1} {2}`n    {3}" -f $_.TimeCreated,$_.Id,$_.ProviderName,(($_.Message -split "`r?`n")[0..1] -join ' ') }
