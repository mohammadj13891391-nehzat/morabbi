# Create PWA PNG icons from a simple drawing (no external deps; System.Drawing)
Add-Type -AssemblyName System.Drawing
$dir = "D:\morabbi\frontend\public\icons"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

function Make-Icon([int]$size, [string]$path) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = "AntiAlias"
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
  $g.Clear([System.Drawing.Color]::FromArgb(255,15,23,42))

  # solid background (gradient constructor via New-Object is fragile on PS5; use solid)
  $accent = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255,19,78,74))
  $rect = New-Object System.Drawing.Rectangle(0,0,$size,$size)
  $g.FillRectangle($accent, $rect)

  # a "book / lesson" glyph: vertical bar + horizontal lines
  $line = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255,250,204,21), [math]::Max(3,[math]::Round($size*0.045)))
  $line.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $line.EndCap   = [System.Drawing.Drawing2D.LineCap]::Round
  $m = [math]::Round($size*0.22)
  # spine
  $g.DrawLine($line, $m, $m, $m, $size-$m)
  # base
  $g.DrawLine($line, $m, $size-$m, [math]::Round($size*0.78), $size-$m)
  # text lines
  $lw = [math]::Round($size*0.34)
  for ($i=0; $i -lt 3; $i++) {
    $y = [math]::Round($m + ($i*([math]::Round($size*0.12))))
    $len = $lw - ($i * [math]::Round($size*0.06))
    $g.DrawLine($line, [math]::Round($size*0.34), $y, [math]::Round($size*0.34+$len), $y)
  }
  # dot
  $dot = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255,250,204,21))
  $dr = [math]::Round($size*0.05)
  $dcx = [math]::Round($size*0.62); $dcy = [math]::Round($size*0.66)
  $g.FillEllipse($dot, ($dcx-$dr), ($dcy-$dr), ($dr*2), ($dr*2))

  $g.Dispose(); $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
  Write-Host "created $path"
}

Make-Icon 192 "$dir\icon-192.png"
Make-Icon 512 "$dir\icon-512.png"
Make-Icon 180 "$dir\apple-touch-icon.png"
"done"
