$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$drawing = [Drawing.Bitmap]::new(328,628,[Drawing.Imaging.PixelFormat]::Format24bppRgb)
$g = [Drawing.Graphics]::FromImage($drawing)
$g.SmoothingMode = 'AntiAlias'
$g.TextRenderingHint = 'AntiAliasGridFit'
$g.ScaleTransform(2,2)
$bg = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new(0,0,164,314),[Drawing.Color]::FromArgb(18,47,87),[Drawing.Color]::FromArgb(4,9,29),82.0)
$g.FillRectangle($bg,0,0,164,314)
$rng = [Random]::new(224615)
for ($i = 0; $i -lt 100; $i++) {
    $b = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb($rng.Next(20,170),189,237,253))
    $size = 0.4 + $rng.NextDouble()*1.2
    $g.FillEllipse($b, [single]($rng.NextDouble()*164), [single]($rng.NextDouble()*314), [single]$size, [single]$size)
    $b.Dispose()
}
$g.TranslateTransform(82,146)
$g.RotateTransform(-31)
foreach ($radius in 79,105,150,236) {
    $pen = [Drawing.Pen]::new([Drawing.Color]::FromArgb(64,120,190,231),0.6)
    $g.DrawEllipse($pen,-$radius,-$radius*0.61,2*$radius,1.22*$radius)
    $pen.Dispose()
}
$ring = [Drawing.Pen]::new([Drawing.Color]::FromArgb(73,194,234),3)
$g.DrawArc($ring,-92,-25,184,50,180,180)
$circle = [Drawing.Drawing2D.GraphicsPath]::new()
$circle.AddEllipse(-53,-53,106,106)
$shade = [Drawing.Drawing2D.PathGradientBrush]::new($circle)
$shade.CenterPoint = [Drawing.PointF]::new(-12,-40)
$shade.CenterColor = [Drawing.Color]::FromArgb(194,255,255)
$shade.SurroundColors = [Drawing.Color[]]@([Drawing.Color]::FromArgb(33,46,145))
$blend = [Drawing.Drawing2D.ColorBlend]::new(5)
$blend.Positions = [single[]]@(0,0.15,0.54,0.8,1)
$blend.Colors = [Drawing.Color[]]@([Drawing.Color]::FromArgb(66,66,170),[Drawing.Color]::FromArgb(19,27,94),[Drawing.Color]::FromArgb(39,104,229),[Drawing.Color]::FromArgb(71,190,253),[Drawing.Color]::FromArgb(216,251,255))
$shade.InterpolationColors = $blend
$g.FillEllipse($shade,-53,-53,106,106)
$ring.Color = [Drawing.Color]::FromArgb(201,249,255)
$ring.Width = 4
$g.DrawArc($ring,-92,-25,184,50,0,180)
$moon = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new(69,-25,16,16),[Drawing.Color]::FromArgb(255,248,172),[Drawing.Color]::FromArgb(250,119,53),66.0)
$g.FillEllipse($moon,69,-25,16,16)
$g.ResetTransform()
$g.ScaleTransform(2,2)
$font = [Drawing.Font]::new('Segoe UI Semibold',14,[Drawing.FontStyle]::Regular,[Drawing.GraphicsUnit]::Pixel)
$fmt = [Drawing.StringFormat]::new()
$fmt.Alignment = 'Center'
$g.DrawString('Orbit Window',$font,[Drawing.Brushes]::White,[Drawing.PointF]::new(82,269),$fmt)
$g.Dispose()
$drawing.Save((Join-Path $PSScriptRoot 'build\art.bmp'), [Drawing.Imaging.ImageFormat]::Bmp)
foreach ($item in $drawing,$bg,$ring,$shade,$circle,$moon,$font,$fmt) { $item.Dispose() }
