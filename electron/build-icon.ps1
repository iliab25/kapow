Add-Type -AssemblyName System.Drawing

function Create-ComicBubbleIcon {
    param(
        [string]$PngPath = "icon.png",
        [string]$IcoPath = "app.ico"
    )

    $size = 512
    $bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    # 1. Speech bubble path
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    
    # Bubble body (rounded rectangle)
    $bx = 36
    $by = 36
    $bw = 440
    $bh = 340
    $radius = 70
    $diameter = $radius * 2

    # Arc Top-Left
    $path.AddArc($bx, $by, $diameter, $diameter, 180, 90)
    # Top edge
    $path.AddLine($bx + $radius, $by, $bx + $bw - $radius, $by)
    # Arc Top-Right
    $path.AddArc($bx + $bw - $diameter, $by, $diameter, $diameter, 270, 90)
    # Right edge
    $path.AddLine($bx + $bw, $by + $radius, $bx + $bw, $by + $bh - $radius)
    # Arc Bottom-Right
    $path.AddArc($bx + $bw - $diameter, $by + $bh - $diameter, $diameter, $diameter, 0, 90)
    # Bottom edge right segment
    $path.AddLine($bx + $bw - $radius, $by + $bh, $bx + 210, $by + $bh)

    # Speech Bubble Tail (points down to bottom-left)
    # Curves from bottom edge down to a point, then back up
    $path.AddBezier(
        (New-Object System.Drawing.PointF ($bx + 210), ($by + $bh)),
        (New-Object System.Drawing.PointF ($bx + 140), ($by + $bh + 40)),
        (New-Object System.Drawing.PointF ($bx + 60), ($by + $bh + 90)),
        (New-Object System.Drawing.PointF 50, 480) # tail tip
    )
    $path.AddBezier(
        (New-Object System.Drawing.PointF 50, 480), # tail tip
        (New-Object System.Drawing.PointF ($bx + 65), ($by + $bh + 50)),
        (New-Object System.Drawing.PointF ($bx + 85), ($by + $bh + 20)),
        (New-Object System.Drawing.PointF ($bx + 100), ($by + $bh)) # back to bubble
    )

    # Bottom edge left segment
    $path.AddLine($bx + 100, $by + $bh, $bx + $radius, $by + $bh)
    # Arc Bottom-Left
    $path.AddArc($bx, $by + $bh - $diameter, $diameter, $diameter, 90, 90)
    # Left edge
    $path.AddLine($bx, $by + $bh - $radius, $bx, $by + $radius)
    $path.CloseFigure()

    # Draw Drop Shadow
    $shadowMatrix = New-Object System.Drawing.Drawing2D.Matrix
    $shadowMatrix.Translate(8, 12)
    $shadowPath = $path.Clone()
    $shadowPath.Transform($shadowMatrix)
    $shadowBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(70, 0, 0, 0))
    $g.FillPath($shadowBrush, $shadowPath)
    $shadowBrush.Dispose()
    $shadowPath.Dispose()
    $shadowMatrix.Dispose()

    # Fill Bubble with vibrant gradient (White to subtle pearlescent cool cyan #f0f7ff to #ffffff)
    $bubbleBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush (
        (New-Object System.Drawing.PointF 0, $by),
        (New-Object System.Drawing.PointF 0, ($by + $bh + 100)),
        ([System.Drawing.Color]::FromArgb(255, 255, 255, 255)),
        ([System.Drawing.Color]::FromArgb(255, 235, 245, 255))
    )
    $g.FillPath($bubbleBrush, $path)
    $bubbleBrush.Dispose()

    # Draw bold comic ink stroke
    $strokePen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 20, 24, 33)), 18
    $strokePen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $strokePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $strokePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawPath($strokePen, $path)
    $strokePen.Dispose()

    # Inside Comic Bubble: Draw a colorful stylized Open Comic Book with panels!
    # Comic book center at x=256, y=200
    $cx = 256
    $cy = 195

    # Book Pages Left & Right
    # Left Page (vibrant Cyan / Blue comic cover: #0284c7)
    $leftPage = New-Object System.Drawing.Drawing2D.GraphicsPath
    $leftPage.AddBezier(
        (New-Object System.Drawing.PointF $cx, ($cy + 85)),
        (New-Object System.Drawing.PointF ($cx - 50), ($cy + 95)),
        (New-Object System.Drawing.PointF ($cx - 100), ($cy + 90)),
        (New-Object System.Drawing.PointF ($cx - 140), ($cy + 75))
    )
    $leftPage.AddLine(($cx - 140), ($cy + 75), ($cx - 140), ($cy - 75))
    $leftPage.AddBezier(
        (New-Object System.Drawing.PointF ($cx - 140), ($cy - 75)),
        (New-Object System.Drawing.PointF ($cx - 100), ($cy - 60)),
        (New-Object System.Drawing.PointF ($cx - 50), ($cy - 65)),
        (New-Object System.Drawing.PointF $cx, ($cy - 75))
    )
    $leftPage.CloseFigure()

    $leftBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush (
        (New-Object System.Drawing.PointF ($cx - 140), 0),
        (New-Object System.Drawing.PointF $cx, 0),
        ([System.Drawing.Color]::FromArgb(255, 14, 165, 233)), # sky-500
        ([System.Drawing.Color]::FromArgb(255, 37, 99, 235))   # blue-600
    )
    $g.FillPath($leftBrush, $leftPage)
    $leftBrush.Dispose()

    $pagePen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 20, 24, 33)), 8
    $pagePen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $g.DrawPath($pagePen, $leftPage)

    # Right Page (vibrant comic Amber / Orange / Red: #f59e0b to #ef4444)
    $rightPage = New-Object System.Drawing.Drawing2D.GraphicsPath
    $rightPage.AddBezier(
        (New-Object System.Drawing.PointF $cx, ($cy + 85)),
        (New-Object System.Drawing.PointF ($cx + 50), ($cy + 95)),
        (New-Object System.Drawing.PointF ($cx + 100), ($cy + 90)),
        (New-Object System.Drawing.PointF ($cx + 140), ($cy + 75))
    )
    $rightPage.AddLine(($cx + 140), ($cy + 75), ($cx + 140), ($cy - 75))
    $rightPage.AddBezier(
        (New-Object System.Drawing.PointF ($cx + 140), ($cy - 75)),
        (New-Object System.Drawing.PointF ($cx + 100), ($cy - 60)),
        (New-Object System.Drawing.PointF ($cx + 50), ($cy - 65)),
        (New-Object System.Drawing.PointF $cx, ($cy - 75))
    )
    $rightPage.CloseFigure()

    $rightBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush (
        (New-Object System.Drawing.PointF $cx, 0),
        (New-Object System.Drawing.PointF ($cx + 140), 0),
        ([System.Drawing.Color]::FromArgb(255, 245, 158, 11)), # amber-500
        ([System.Drawing.Color]::FromArgb(255, 239, 68, 68))   # red-500
    )
    $g.FillPath($rightBrush, $rightPage)
    $rightBrush.Dispose()

    $g.DrawPath($pagePen, $rightPage)

    # Comic panels inside pages (white rectangular mini panels)
    $panelBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(220, 255, 255, 255))
    $panelPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(200, 20, 24, 33)), 4

    # Left page panels
    $g.FillRectangle($panelBrush, ($cx - 122), ($cy - 50), 45, 45)
    $g.DrawRectangle($panelPen, ($cx - 122), ($cy - 50), 45, 45)
    $g.FillRectangle($panelBrush, ($cx - 68), ($cy - 52), 48, 45)
    $g.DrawRectangle($panelPen, ($cx - 68), ($cy - 52), 48, 45)
    $g.FillRectangle($panelBrush, ($cx - 122), ($cy + 8), 102, 50)
    $g.DrawRectangle($panelPen, ($cx - 122), ($cy + 8), 102, 50)

    # Right page panels
    $g.FillRectangle($panelBrush, ($cx + 20), ($cy - 52), 102, 45)
    $g.DrawRectangle($panelPen, ($cx + 20), ($cy - 52), 102, 45)
    $g.FillRectangle($panelBrush, ($cx + 20), ($cy + 6), 48, 52)
    $g.DrawRectangle($panelPen, ($cx + 20), ($cy + 6), 48, 52)
    $g.FillRectangle($panelBrush, ($cx + 76), ($cy + 8), 46, 50)
    $g.DrawRectangle($panelPen, ($cx + 76), ($cy + 8), 46, 50)

    # Book spine line
    $spinePen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 20, 24, 33)), 9
    $spinePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $spinePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawLine($spinePen, $cx, ($cy - 77), $cx, ($cy + 87))
    $spinePen.Dispose()

    $panelBrush.Dispose()
    $panelPen.Dispose()
    $pagePen.Dispose()
    $path.Dispose()

    # Save 512x512 Master PNG
    $bmp.Save($PngPath, [System.Drawing.Imaging.ImageFormat]::Png)

    # Generate multi-res Windows .ico file
    $sizes = @(256, 128, 64, 48, 32, 16)
    $pngStreams = @()

    foreach ($s in $sizes) {
        $resized = New-Object System.Drawing.Bitmap $s, $s, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $rg = [System.Drawing.Graphics]::FromImage($resized)
        $rg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $rg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $rg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $rg.DrawImage($bmp, 0, 0, $s, $s)
        $rg.Dispose()

        $ms = New-Object System.IO.MemoryStream
        $resized.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
        $pngStreams += ,@($s, $ms.ToArray())
        $ms.Dispose()
        $resized.Dispose()
    }

    # Write Windows ICO binary structure
    $fs = [System.IO.File]::Create($IcoPath)
    $bw = New-Object System.IO.BinaryWriter $fs

    # ICONDIR header
    $bw.Write([uint16]0) # Reserved
    $bw.Write([uint16]1) # Type: 1 = ICO
    $bw.Write([uint16]$sizes.Count) # Image count

    # Calculate image data offset
    # Header is 6 bytes. Each directory entry is 16 bytes.
    $offset = 6 + (16 * $sizes.Count)

    # ICONDIRENTRY entries
    foreach ($entry in $pngStreams) {
        $s = $entry[0]
        $bytes = $entry[1]
        
        $widthByte = if ($s -ge 256) { [byte]0 } else { [byte]$s }
        $heightByte = if ($s -ge 256) { [byte]0 } else { [byte]$s }

        $bw.Write($widthByte)     # Width
        $bw.Write($heightByte)    # Height
        $bw.Write([byte]0)        # Color count
        $bw.Write([byte]0)        # Reserved
        $bw.Write([uint16]1)      # Color planes
        $bw.Write([uint16]32)     # Bits per pixel
        $bw.Write([uint32]$bytes.Length) # Image size in bytes
        $bw.Write([uint32]$offset)       # Image file offset

        $offset += $bytes.Length
    }

    # Image Data (PNG chunks)
    foreach ($entry in $pngStreams) {
        $bw.Write($entry[1])
    }

    $bw.Flush()
    $bw.Dispose()
    $fs.Dispose()
    $g.Dispose()
    $bmp.Dispose()

    Write-Output "Successfully generated: $PngPath and $IcoPath"
}

Create-ComicBubbleIcon -PngPath "icon.png" -IcoPath "app.ico"

