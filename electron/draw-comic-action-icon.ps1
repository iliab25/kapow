Add-Type -AssemblyName System.Drawing

function New-KapowTileIcon {
    param(
        [string]$OutPng = "kapow-icon.png",
        [string]$OutIco = "kapow-app.ico"
    )

    $size = 512
    $bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.Clear([System.Drawing.Color]::Transparent)

    # 1. Rounded-square dark navy app tile
    $pad = 24
    $tileW = $size - ($pad * 2)
    $radius = 96
    $d = $radius * 2
    $tilePath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $tilePath.AddArc($pad, $pad, $d, $d, 180, 90)
    $tilePath.AddLine($pad + $radius, $pad, $pad + $tileW - $radius, $pad)
    $tilePath.AddArc($pad + $tileW - $d, $pad, $d, $d, 270, 90)
    $tilePath.AddLine($pad + $tileW, $pad + $radius, $pad + $tileW, $pad + $tileW - $radius)
    $tilePath.AddArc($pad + $tileW - $d, $pad + $tileW - $d, $d, $d, 0, 90)
    $tilePath.AddLine($pad + $tileW - $radius, $pad + $tileW, $pad + $radius, $pad + $tileW)
    $tilePath.AddArc($pad, $pad + $tileW - $d, $d, $d, 90, 90)
    $tilePath.CloseFigure()

    $tileBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush (
        (New-Object System.Drawing.PointF 0, $pad),
        (New-Object System.Drawing.PointF 0, ($pad + $tileW)),
        ([System.Drawing.Color]::FromArgb(255, 29, 43, 74)),
        ([System.Drawing.Color]::FromArgb(255, 20, 31, 56))
    )
    $g.FillPath($tileBrush, $tilePath)
    $tileBrush.Dispose()

    $tileBorder = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(24, 255, 255, 255)), 2
    $g.DrawPath($tileBorder, $tilePath)
    $tileBorder.Dispose()

    $cx = 252.0
    $cy = 258.0

    # 2. Secondary red-orange spikes peeking behind
    $backSpikes = 10
    $backPts = New-Object 'System.Collections.Generic.List[System.Drawing.PointF]'
    for ($i = 0; $i -lt $backSpikes; $i++) {
        $a = ($i * 2.0 * [Math]::PI) / $backSpikes + 0.18
        $rOut = if ($i % 2 -eq 0) { 202 } else { 178 }
        $backPts.Add((New-Object System.Drawing.PointF ([float]($cx + [Math]::Cos($a) * $rOut)), ([float]($cy + [Math]::Sin($a) * $rOut))))
        $aIn = $a + ([Math]::PI / $backSpikes)
        $backPts.Add((New-Object System.Drawing.PointF ([float]($cx + [Math]::Cos($aIn) * 105)), ([float]($cy + [Math]::Sin($aIn) * 105))))
    }
    $backPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $backPath.AddPolygon($backPts.ToArray())
    $backBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 239, 68, 45))
    $g.FillPath($backBrush, $backPath)
    $backBrush.Dispose(); $backPath.Dispose()

    # 3. Main asymmetric yellow-to-orange comic starburst
    $outerR = @(224, 178, 232, 170, 218, 186, 228, 172, 214)
    $innerR = @(102, 88, 112, 86, 105, 92, 108, 88, 100)
    $jitter = @(0.05, -0.08, 0.09, -0.04, 0.07, -0.09, 0.04, 0.08, -0.06)
    $n = $outerR.Count
    $mainPts = New-Object 'System.Collections.Generic.List[System.Drawing.PointF]'
    for ($i = 0; $i -lt $n; $i++) {
        $baseA = ($i * 2.0 * [Math]::PI) / $n - 0.28
        $aO = $baseA + $jitter[$i]
        $mainPts.Add((New-Object System.Drawing.PointF ([float]($cx + [Math]::Cos($aO) * $outerR[$i])), ([float]($cy + [Math]::Sin($aO) * $outerR[$i]))))
        $aI = $baseA + ([Math]::PI / $n) - ($jitter[$i] * 0.5)
        $mainPts.Add((New-Object System.Drawing.PointF ([float]($cx + [Math]::Cos($aI) * $innerR[$i])), ([float]($cy + [Math]::Sin($aI) * $innerR[$i]))))
    }
    $mainPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $mainPath.AddPolygon($mainPts.ToArray())

    $mainBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush (
        (New-Object System.Drawing.PointF 90, 90),
        (New-Object System.Drawing.PointF 420, 420),
        ([System.Drawing.Color]::FromArgb(255, 253, 224, 71)),
        ([System.Drawing.Color]::FromArgb(255, 245, 158, 11))
    )
    $g.FillPath($mainBrush, $mainPath)
    $mainBrush.Dispose()

    $inkPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 15, 23, 42)), 8
    $inkPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Miter
    $g.DrawPath($inkPen, $mainPath)
    $inkPen.Dispose(); $mainPath.Dispose()

    $tilePath.Dispose()
    $g.Dispose()

    $bmp.Save($OutPng, [System.Drawing.Imaging.ImageFormat]::Png)

    # Also build multi-res .ico
    $sizes = @(256, 128, 64, 48, 32, 16)
    $pngStreams = @()
    foreach ($s in $sizes) {
        $resized = New-Object System.Drawing.Bitmap $s, $s, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $rg = [System.Drawing.Graphics]::FromImage($resized)
        $rg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $rg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $rg.DrawImage($bmp, 0, 0, $s, $s)
        $rg.Dispose()
        $ms = New-Object System.IO.MemoryStream
        $resized.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
        $pngStreams += ,@($s, $ms.ToArray())
        $ms.Dispose(); $resized.Dispose()
    }
    $fs = [System.IO.File]::Create($OutIco)
    $bw = New-Object System.IO.BinaryWriter $fs
    $bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]$sizes.Count)
    $offset = 6 + (16 * $sizes.Count)
    foreach ($entry in $pngStreams) {
        $s = $entry[0]; $bytes = $entry[1]
        $wb = if ($s -ge 256) { [byte]0 } else { [byte]$s }
        $bw.Write($wb); $bw.Write($wb); $bw.Write([byte]0); $bw.Write([byte]0)
        $bw.Write([uint16]1); $bw.Write([uint16]32)
        $bw.Write([uint32]$bytes.Length); $bw.Write([uint32]$offset)
        $offset += $bytes.Length
    }
    foreach ($entry in $pngStreams) { $bw.Write($entry[1]) }
    $bw.Flush(); $bw.Dispose(); $fs.Dispose()
    $bmp.Dispose()

    Write-Output "Generated $OutPng and $OutIco"
}

New-KapowTileIcon -OutPng "kapow-icon.png" -OutIco "kapow-app.ico"
