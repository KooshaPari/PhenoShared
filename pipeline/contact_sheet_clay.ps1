Add-Type -AssemblyName System.Drawing

$root = "E:\koosh\Agents\scratch\cs2-decimation-proof\out\epic_body\renders_clay"
$outDir = "E:\koosh\Agents\scratch\cs2-decimation-proof\out\epic_body"

$items = @(
    @{n = "HIGH  981,077 tris";       f = "HIGH_34front.png"},
    @{n = "LOD  10,000 tris (1.0%)";  f = "LOD_10000_34front.png"},
    @{n = "LOD   2,000 tris (0.20%)"; f = "LOD_2000_34front.png"},
    @{n = "LOD     500 tris (0.05%)"; f = "LOD_500_34front.png"}
)

$cols = 2
$thumbW = 960
$thumbH = 540
$pad = 12
$labelH = 34
$rows = [math]::Ceiling($items.Count / $cols)
$W = $cols * $thumbW + ($cols + 1) * $pad
$H = $rows * ($thumbH + $labelH) + ($rows + 1) * $pad
$bmp = New-Object System.Drawing.Bitmap $W, $H
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.Clear([System.Drawing.Color]::FromArgb(16, 16, 20))
$font = New-Object System.Drawing.Font("Consolas", 18, [System.Drawing.FontStyle]::Bold)
$brush = [System.Drawing.Brushes]::White

for ($i = 0; $i -lt $items.Count; $i++) {
    $r = [math]::Floor($i / $cols)
    $c = $i % $cols
    $x = $pad + $c * ($thumbW + $pad)
    $y = $pad + $r * ($thumbH + $labelH + $pad)
    $img = [System.Drawing.Image]::FromFile((Join-Path $root $items[$i].f))
    $g.DrawImage($img, $x, $y, $thumbW, $thumbH)
    $img.Dispose()
    $g.DrawString($items[$i].n, $font, $brush, $x + 4, $y + $thumbH + 5)
}

$dest = Join-Path $outDir "proof_clay_ladder.png"
$bmp.Save($dest, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
Write-Output "WROTE $dest"
