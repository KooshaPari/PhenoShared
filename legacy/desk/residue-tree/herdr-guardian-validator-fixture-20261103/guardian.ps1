param(
 [string]$Source = "$env:APPDATA\herdr\session.json",
 [string]$Destination = "$env:LOCALAPPDATA\herdr-independent-snapshots"
)
$ErrorActionPreference='Stop'
function AssertNoReparse([string]$Path) {
 $cursor=[IO.Path]::GetFullPath($Path)
 while($cursor){
  if(Test-Path -LiteralPath $cursor){$item=Get-Item -Force -LiteralPath $cursor; if(($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0){throw "Reparse path rejected"}}
  $next=[IO.Directory]::GetParent($cursor)
  if($null -eq $next){break}; $cursor=$next.FullName
 }
}
function AssertPrivate([string]$Path,[bool]$IsDirectory) {
 $acl=Get-Acl -LiteralPath $Path
 $self=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
 $owner=([Security.Principal.NTAccount]$acl.Owner).Translate([Security.Principal.SecurityIdentifier]).Value
 if($owner -ne $self -or -not $acl.AreAccessRulesProtected){throw 'Unsafe guardian owner or inheritance'}
 $allowed=if($IsDirectory){@($self,'S-1-5-18')}else{@('S-1-3-4','S-1-5-18')}
 if($acl.Access.Count -ne 2){throw 'Unexpected guardian ACL count'}
 foreach($r in $acl.Access){$sid=$r.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value; if($sid -notin $allowed -or $r.AccessControlType -ne 'Allow' -or $r.FileSystemRights -ne [Security.AccessControl.FileSystemRights]::FullControl){throw 'Unexpected guardian ACL'}}
}
AssertNoReparse $PSCommandPath
AssertNoReparse (Join-Path $PSScriptRoot 'herdr-private-copy.cs')
AssertNoReparse $Source
AssertNoReparse $Destination
AssertPrivate $PSScriptRoot $true
AssertPrivate $PSCommandPath $false
AssertPrivate (Join-Path $PSScriptRoot 'herdr-private-copy.cs') $false

Add-Type -Path (Join-Path $PSScriptRoot 'herdr-private-copy.cs')
$mutex=[Threading.Mutex]::new($false,'Local\HerdrIndependentSnapshot20261103')
$held=$false
try {
 try { $held=$mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $held=$true }
 if(-not $held){ 'SKIP_BUSY'; exit 0 }
 if(-not (Test-Path -LiteralPath $Destination)) {
  $parent=Split-Path -Parent $Destination
  if(-not (Test-Path -LiteralPath $parent)){throw 'Destination parent missing'}
  New-Item -ItemType Directory -Path $Destination -ErrorAction Stop | Out-Null
  $acl=[System.Security.AccessControl.DirectorySecurity]::new()
  $acl.SetAccessRuleProtection($true,$false)
  $user=[System.Security.Principal.WindowsIdentity]::GetCurrent().User
  $system=[System.Security.Principal.SecurityIdentifier]::new('S-1-5-18')
  $inherit=[System.Security.AccessControl.InheritanceFlags]::ContainerInherit -bor [System.Security.AccessControl.InheritanceFlags]::ObjectInherit
  foreach($sid in @($user,$system)) { $rule=[System.Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl',$inherit,'None','Allow'); $acl.AddAccessRule($rule) }
  Set-Acl -LiteralPath $Destination -AclObject $acl
 }
 if(((Get-Item -LiteralPath $Destination -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0){throw 'Destination must not be a reparse point'}
 $acl=Get-Acl -LiteralPath $Destination
 $current=[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
 if(-not $acl.AreAccessRulesProtected){throw 'Destination inheritance is enabled'}
 $owner=([System.Security.Principal.NTAccount]$acl.Owner).Translate([System.Security.Principal.SecurityIdentifier]).Value
 if($owner -ne $current){throw 'Unexpected destination owner'}
 foreach($rule in $acl.Access){$sid=$rule.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value; if($sid -notin @($current,'S-1-5-18') -or $rule.AccessControlType -ne 'Allow'){throw 'Unexpected destination ACL'}}
 if($acl.Access.Count -ne 2){throw 'Unexpected destination ACL count'}
 $f=[IO.File]::Open($Source,[IO.FileMode]::Open,[IO.FileAccess]::Read,([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete))
 try { $m=[IO.MemoryStream]::new(); try {$f.CopyTo($m); $bytes=$m.ToArray()} finally {$m.Dispose()} } finally {$f.Dispose()}
 $j=[Text.Encoding]::UTF8.GetString($bytes) | ConvertFrom-Json
 if($j.version -ne 3 -or $null -eq $j.workspaces -or $j.workspaces -isnot [array] -or $j.workspaces.Count -lt 1){throw 'Invalid session snapshot structure'}
 $validator=Join-Path $PSScriptRoot 'herdr-validator.exe'
 AssertNoReparse $validator
 AssertPrivate $validator $false
 $start=[Diagnostics.ProcessStartInfo]::new()
 $start.FileName=$validator
 $start.ArgumentList.Add('-')
 $start.UseShellExecute=$false
 $start.CreateNoWindow=$true
 $start.RedirectStandardInput=$true
 $start.RedirectStandardOutput=$true
 $start.RedirectStandardError=$true
 $vp=[Diagnostics.Process]::Start($start)
 try {
  $vp.StandardInput.BaseStream.Write($bytes,0,$bytes.Length)
  $vp.StandardInput.Close()
  if(-not $vp.WaitForExit(10000)){throw 'Validator did not finish'}
  if($vp.ExitCode -ne 0){throw 'Herdr parser rejected session'}
 } finally { $vp.Dispose() }
 $hash=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes)).ToLowerInvariant()
 $again=(Get-FileHash -Algorithm SHA256 -LiteralPath $Source).Hash.ToLowerInvariant()
 if($hash -ne $again){'SKIP_SOURCE_CHANGED'; exit 0}
 $existing=@(Get-ChildItem -LiteralPath $Destination -File -Filter 'session-*.json')
 if(@($existing | Where-Object {$_.Name -like "*-$hash.json"}).Count -gt 0){'SKIP_UNCHANGED'; exit 0}
 if($existing.Count -ge 1000){throw 'Snapshot cap reached; no files removed'}
 $name='session-'+[DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffffffZ')+'-'+$hash
 $pending=Join-Path $Destination ($name+'.pending')
 $final=Join-Path $Destination ($name+'.json')
 [HerdrPrivateCopy]::Write($pending,$bytes)
 if((Get-FileHash -Algorithm SHA256 -LiteralPath $pending).Hash.ToLowerInvariant() -ne $hash){throw 'Copy hash mismatch'}
 [IO.File]::Move($pending,$final)
 'SNAPSHOT_SAVED sha256='+$hash
} finally {if($held){$mutex.ReleaseMutex()};$mutex.Dispose()}
