$ErrorActionPreference = 'Continue'
$repos = @(
  'zeux/meshoptimizer',
  'jpcy/xatlas',
  'wjakob/instant-meshes',
  'cnr-isti-vclab/PyMeshLab',
  'isl-org/Open3D',
  'mikedh/trimesh',
  'assimp/assimp',
  'blender/blender'
)
$h = @{ 'User-Agent' = 'research-agent'; 'Accept' = 'application/vnd.github+json' }
$rows = @()
foreach ($r in $repos) {
  $row = [ordered]@{ repo = $r; spdx = ''; archived = ''; pushed = ''; stars = ''; workflows = ''; latest_release = ''; err = '' }
  try {
    $d = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $r) -Headers $h -TimeoutSec 40
    $row.spdx = $d.license.spdx_id
    $row.archived = $d.archived
    $row.pushed = ([string]$d.pushed_at).Substring(0, 10)
    $row.stars = $d.stargazers_count
    try {
      $w = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $r + '/actions/workflows') -Headers $h -TimeoutSec 40
      $row.workflows = $w.total_count
    } catch { $row.workflows = 'none' }
    try {
      $x = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $r + '/releases/latest') -Headers $h -TimeoutSec 40
      $row.latest_release = $x.tag_name
    } catch { $row.latest_release = 'none' }
  } catch {
    $row.err = $_.Exception.Message
  }
  $rows += [pscustomobject]$row
  Start-Sleep -Milliseconds 250
}
$rows | Export-Csv -NoTypeInformation -Path 'E:\koosh\Agents\scratch\cs2-decimation-proof\research\github_tools.csv'
$rows | Format-Table -AutoSize | Out-String -Width 200
