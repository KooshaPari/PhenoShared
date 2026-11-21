function Probe($name, $url) {
  Write-Output ('=== ' + $name + ' ' + $url)
  try {
    $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 45 -UserAgent 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    Write-Output ('HTTP ' + $r.StatusCode + ' bytes=' + $r.RawContentLength)
    $t = ($r.Content -replace '<script[\s\S]*?</script>', ' ' -replace '<style[\s\S]*?</style>', ' ' -replace '<[^>]+>', ' ' -replace '&nbsp;', ' ' -replace '&amp;', '&' -replace '\s+', ' ')
    $m = [regex]::Matches($t, '[^.]{0,200}(output|Output|ownership|own the|commercial use|reserve all rights)[^.]{0,260}\.')
    $i = 0
    foreach ($s in $m) {
      if ($i -ge 6) { break }
      Write-Output ('  * ' + $s.Value.Trim())
      $i++
    }
    if ($m.Count -eq 0) { Write-Output '  (no ownership sentence matched)' }
  } catch {
    Write-Output ('ERR ' + $_.Exception.Message)
  }
}
Probe 'meshy-terms' 'https://www.meshy.ai/terms'
Probe 'tripo-terms' 'https://www.tripo3d.ai/terms'
Probe 'atlascloud' 'https://www.atlascloud.ai/'
