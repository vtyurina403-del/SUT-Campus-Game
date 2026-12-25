param([string]$Package)
$ErrorActionPreference = 'Stop'
$version = '1.0.3405.78'
$sha = 'D035807B2AABA871E8C014759626F566E96934E6CE6F0587056EE81D5228C373'
$sdk = 'microsoft.web.webview2'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$expected = @{
    'lib/net462/Microsoft.Web.WebView2.Core.dll' = 'D684F9F3D91FE7C8E210FAE55A335533D49822974A59413993A2CE0C10D11A9E'
    'lib/net462/Microsoft.Web.WebView2.WinForms.dll' = 'E743A1F78C24C4FA8E226756088D93219B2A09550952F780954C6178C0DAEB20'
    'runtimes/win-x64/native/WebView2Loader.dll' = 'AE26D6EF7C8F6B533585EAD76318B6CBF8EFAD708064953A312DD97F4761BA45'
    'LICENSE.txt' = '0AF8F1B807512AAE39C2AC1AA4D0CAE65CABECB6FD554B8439A5162A0D6ECA55'
    'NOTICE.txt' = '106423785C5B7EBA0A8E61D1837F2132E9C828E20AD530F565D981C1DF60DD90'
}
# Leave identical SDK files untouched. A running copy may have them open.
$missing = foreach ($name in $expected.Keys) {
    $dest = Join-Path $PSScriptRoot ([IO.Path]::GetFileName($name))
    if (!(Test-Path -LiteralPath $dest) -or (Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash -ne $expected[$name]) {
        $name
    }
}
if ($Package -or $missing) {
    if (!$Package) {
        $Package = Join-Path $env:TEMP "$sdk.$version.nupkg"
        if (!(Test-Path -LiteralPath $Package)) {
            Invoke-WebRequest -UseBasicParsing -Uri "https://api.nuget.org/v3-flatcontainer/$sdk/$version/$sdk.$version.nupkg" -OutFile $Package
        }
    }
    if ((Get-FileHash -LiteralPath $Package -Algorithm SHA256).Hash -ne $sha) {
        throw 'WebView2 SDK checksum mismatch.'
    }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Package).Path)
    try {
        foreach ($name in $missing) {
            $file = $archive.GetEntry($name)
            $dest = Join-Path $PSScriptRoot $file.Name
            [IO.Compression.ZipFileExtensions]::ExtractToFile($file, $dest, $true)
        }
    } finally { $archive.Dispose() }
}

function New-CampusIcon([string]$Destination) {
    # Draw at double size, then encode a separate image for each desktop scale.
    Add-Type -AssemblyName System.Drawing
    $canvas = [Drawing.Bitmap]::new(512,512)
    $g = [Drawing.Graphics]::FromImage($canvas)
    $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.ScaleTransform(2,2)
    $path = [Drawing.Drawing2D.GraphicsPath]::new()
    $path.AddArc(5,5,92,92,180,90)
    $path.AddArc(159,5,92,92,270,90)
    $path.AddArc(159,159,92,92,0,90)
    $path.AddArc(5,159,92,92,90,90)
    $path.CloseFigure()
    $palette = @{}
    foreach ($hex in '0B1F38','124E60','FDF3D1','34DBBF','0FA99D','FFBD45','FF854B') {
        $palette[$hex] = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml("#$hex"))
    }
    $navy,$night,$ivory,$mint,$teal,$gold,$orange = $palette['0B1F38','124E60','FDF3D1','34DBBF','0FA99D','FFBD45','FF854B']
    $sky = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new(0,0,256,256),$night.Color,$navy.Color,90)
    $rim = [Drawing.Pen]::new($navy,7)
    $hands = [Drawing.Pen]::new($navy,9)
    $hands.StartCap = $hands.EndCap = [Drawing.Drawing2D.LineCap]::Round
    try {
        $g.FillPath($sky,$path)
        $g.DrawPath($rim,$path)
        # Lantern clock, cornices, colonnades, and a small evening star.
        $g.FillRectangle($teal,30,145,196,65)
        $g.FillRectangle($mint,27,137,202,11)
        foreach ($x in 38,59,184,205) { $g.FillRectangle($night,$x,158,12,43) }
        $g.FillRectangle($navy,71,81,114,130)
        $g.FillRectangle($mint,78,72,100,141)
        $g.FillRectangle($teal,151,72,27,141)
        $g.FillRectangle($night,88,80,80,132)
        foreach ($x in 97,122,147) { $g.FillRectangle($ivory,$x,163,12,47) }
        $g.FillRectangle($gold,78,145,100,10)
        $g.FillEllipse($navy,83,65,90,90)
        $g.FillEllipse($ivory,90,72,76,76)
        $g.DrawLine($hands,128,86,128,110)
        $g.DrawLine($hands,128,110,146,119)
        $g.FillEllipse($orange,122,104,12,12)
        $g.FillRectangle($teal,74,58,108,12)
        $g.FillRectangle($ivory,66,48,124,12)
        $g.FillRectangle($gold,83,36,90,12)
        $g.FillRectangle($ivory,37,209,182,9)
        $g.FillPolygon($gold,[Drawing.Point[]]@(
            [Drawing.Point]::new(209,67), [Drawing.Point]::new(215,85),
            [Drawing.Point]::new(231,91), [Drawing.Point]::new(215,97),
            [Drawing.Point]::new(209,115),[Drawing.Point]::new(203,97),
            [Drawing.Point]::new(187,91), [Drawing.Point]::new(203,85)
        ))
    } finally {
        $sky.Dispose(); $hands.Dispose(); $rim.Dispose(); $path.Dispose(); $g.Dispose()
        foreach ($b in $palette.Values) { $b.Dispose() }
    }
    $sizes = @(16,20,24,32,40,48,64,96,128,256)
    $out = [IO.BinaryWriter]::new([IO.File]::Create($Destination))
    try {
        $out.Write([uint16]0); $out.Write([uint16]1); $out.Write([uint16]$sizes.Count)
        $offset = 6 + 16 * $sizes.Count
        foreach ($size in $sizes) {
            $frame = [Drawing.Bitmap]::new($size,$size)
            $draw = [Drawing.Graphics]::FromImage($frame)
            $png = [IO.MemoryStream]::new()
            try {
                $draw.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $draw.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::Half
                $draw.DrawImage($canvas,0,0,$size,$size)
                $frame.Save($png,[Drawing.Imaging.ImageFormat]::Png)
                $out.Write([byte]($size % 256)); $out.Write([byte]($size % 256))
                $out.Write([uint16]0); $out.Write([uint16]1); $out.Write([uint16]32)
                $out.Write([uint32]$png.Length); $out.Write([uint32]$offset)
                $entry = $out.BaseStream.Position
                $out.BaseStream.Position = $offset
                $out.Write($png.ToArray())
                $offset += $png.Length
                $out.BaseStream.Position = $entry
            } finally { $draw.Dispose(); $frame.Dispose(); $png.Dispose() }
        }
    } finally { $out.Dispose(); $canvas.Dispose() }
}

$exe = Join-Path (Split-Path -Parent $PSScriptRoot) '又见沈工大.exe'
$icon = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString('N') + '.ico')
try {
    New-CampusIcon $icon
    & $compiler /nologo /codepage:65001 /target:winexe /optimize+ /platform:x64 /win32icon:"$icon" /out:"$exe" `
        /r:System.Drawing.dll /r:System.Windows.Forms.dll `
        /r:"$PSScriptRoot\Microsoft.Web.WebView2.Core.dll" /r:"$PSScriptRoot\Microsoft.Web.WebView2.WinForms.dll" `
        "$PSScriptRoot\Launcher.cs" "$PSScriptRoot\FlightCheck.cs"
    if ($LASTEXITCODE -ne 0) { throw 'Compilation failed.' }
    Write-Output $exe
} finally {
    if (Test-Path -LiteralPath $icon) { Remove-Item -LiteralPath $icon }
}
