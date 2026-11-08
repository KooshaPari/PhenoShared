$ErrorActionPreference='SilentlyContinue'
"=== disk/ntfs events last 30 min ==="
Get-WinEvent -FilterHashtable @{LogName='System'; StartTime=(Get-Date).AddMinutes(-30); Id=7,51,55,98,153,129,157} -MaxEvents 15 |
  Select-Object TimeCreated,Id,ProviderName | Format-Table -AutoSize | Out-String -Width 90
"=== samples ==="
Get-WinEvent -FilterHashtable @{LogName='System'; StartTime=(Get-Date).AddMinutes(-30); Id=7,51,55,153} -MaxEvents 4 |
  ForEach-Object { "[{0}] id={1} {2}" -f $_.TimeCreated,$_.Id,(($_.Message -split "`n")[0]) }
"=== D: and E: free ==="
fsutil volume diskfree D: | Select-String 'Total free'
fsutil volume diskfree E: | Select-String 'Total free'
