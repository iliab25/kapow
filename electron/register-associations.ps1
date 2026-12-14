# CBView File Association Script (per-user, no admin rights required)
param(
    [switch]$Unregister
)

$ErrorActionPreference = "Stop"

$appDir = $PSScriptRoot
$exePath = Join-Path $appDir "CBView.exe"
$icoPath = Join-Path $appDir "app.ico"

if (-not (Test-Path $exePath)) {
    Write-Error "CBView.exe not found in $appDir"
    exit 1
}

$progId = "CBView.Comic"
$extensions = @(".cbr", ".cbz", ".cb7", ".cbt")

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public class ShellNotifier {
    [DllImport("shell32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    public static extern void SHChangeNotify(int wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);
}
"@

if ($Unregister) {
    Write-Host "Unregistering CBView file associations..." -ForegroundColor Yellow

    foreach ($ext in $extensions) {
        # Remove from OpenWithProgids
        $owPath = "HKCU:\Software\Classes\$ext\OpenWithProgids"
        if (Test-Path $owPath) {
            Remove-ItemProperty -Path $owPath -Name $progId -ErrorAction SilentlyContinue
        }

        # If current default is CBView.Comic, reset it
        $extPath = "HKCU:\Software\Classes\$ext"
        if (Test-Path $extPath) {
            $curr = (Get-ItemProperty -Path $extPath -Name "(Default)" -ErrorAction SilentlyContinue)."(Default)"
            if ($curr -eq $progId) {
                Set-ItemProperty -Path $extPath -Name "(Default)" -Value ""
            }
        }
    }

    # Remove ProgID
    if (Test-Path "HKCU:\Software\Classes\$progId") {
        Remove-Item -Path "HKCU:\Software\Classes\$progId" -Recurse -Force
    }

    # Remove Capabilities
    if (Test-Path "HKCU:\Software\CBView") {
        Remove-Item -Path "HKCU:\Software\CBView" -Recurse -Force
    }

    if (Test-Path "HKCU:\Software\RegisteredApplications") {
        Remove-ItemProperty -Path "HKCU:\Software\RegisteredApplications" -Name "CBView" -ErrorAction SilentlyContinue
    }

    [ShellNotifier]::SHChangeNotify(0x08000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)
    Write-Host "CBView associations unregistered successfully." -ForegroundColor Green
    return
}

Write-Host "Registering CBView for .cbr, .cbz, .cb7, .cbt..." -ForegroundColor Cyan

# 1. Create ProgID
$progIdPath = "HKCU:\Software\Classes\$progId"
New-Item -Path $progIdPath -Force | Out-Null
Set-ItemProperty -Path $progIdPath -Name "(Default)" -Value "Comic Book Archive"
Set-ItemProperty -Path $progIdPath -Name "FriendlyTypeName" -Value "Comic Book Archive"

# Default Icon
$iconPathKey = "$progIdPath\DefaultIcon"
New-Item -Path $iconPathKey -Force | Out-Null
$iconTarget = if (Test-Path $icoPath) { "`"$icoPath`",0" } else { "`"$exePath`",0" }
Set-ItemProperty -Path $iconPathKey -Name "(Default)" -Value $iconTarget

# Shell Open Command
$cmdPathKey = "$progIdPath\shell\open\command"
New-Item -Path $cmdPathKey -Force | Out-Null
Set-ItemProperty -Path $cmdPathKey -Name "(Default)" -Value "`"$exePath`" `"%1`""

# 2. Register Extensions
foreach ($ext in $extensions) {
    $extPath = "HKCU:\Software\Classes\$ext"
    New-Item -Path $extPath -Force | Out-Null
    Set-ItemProperty -Path $extPath -Name "(Default)" -Value $progId
    Set-ItemProperty -Path $extPath -Name "Content Type" -Value "application/x-cbz"

    $owKey = "$extPath\OpenWithProgids"
    New-Item -Path $owKey -Force | Out-Null
    Set-ItemProperty -Path $owKey -Name $progId -Value ""
}

# 3. Register Application Capabilities (Windows 10/11 Default Apps registry)
$capPath = "HKCU:\Software\CBView\Capabilities"
New-Item -Path $capPath -Force | Out-Null
Set-ItemProperty -Path $capPath -Name "ApplicationDescription" -Value "Fast, modern comic book reader for CBR and CBZ archives."
Set-ItemProperty -Path $capPath -Name "ApplicationName" -Value "CBView"

$faPath = "$capPath\FileAssociations"
New-Item -Path $faPath -Force | Out-Null
foreach ($ext in $extensions) {
    Set-ItemProperty -Path $faPath -Name $ext -Value $progId
}

$regAppPath = "HKCU:\Software\RegisteredApplications"
New-Item -Path $regAppPath -Force | Out-Null
Set-ItemProperty -Path $regAppPath -Name "CBView" -Value "Software\CBView\Capabilities"

# 4. Notify Windows Shell of association changes
[ShellNotifier]::SHChangeNotify(0x08000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)

Write-Host "Done! CBView is now registered as the handler for .cbr and .cbz files." -ForegroundColor Green
Write-Host "Icons and context menus have been updated." -ForegroundColor Cyan

