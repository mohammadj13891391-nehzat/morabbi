param(
    [string]$LocalDir  = 'D:\morabbi\publish\api',
    [string]$RemoteRoot = 'httpdocs/api',
    [string]$WebConfig = 'C:\Users\Ya Mahdi\AppData\Local\Temp\opencode\prod-api-backup-20261223\web.config',
    [string]$Suffix    = 'bak1229',
    [string]$Host_     = '45.159.112.150',
    [string]$User      = 'clwsevyb',
    [string]$Pass      = 'u9!R08dWgEN*3q'
)

# دیپلوی بکند با ترفند rename-then-upload (§۳ سند PROD_DEPLOY_WINDOWS_FTP.md):
# ۱) هر فایل روی سرور با Python ftplib (RNFR/RNTO) به .old1 تغییرنام می‌یابد
#    (curl این سرور rename را ناقص اجرا می‌کند؛ Python خام کار می‌کند)
# ۲) فایل جدید با curl STOR آپلود می‌شود
# ۳) اندازه‌های دوری با .NET FtpWebRequest راستی‌آزمایی می‌شود
# ۴) web.config دوباره آپلود می‌شود (لمس) → ANCM فقط همین اپ را restart می‌کند
# فایل‌های .old1 حذف نمی‌شوند — بعد از سلامت‌چک و تأیید، جداگانه حذف می‌شوند.

$ErrorActionPreference = 'Stop'
$files = @(
    'EducationalPlatform.Morabbi.API.deps.json',
    'EducationalPlatform.Morabbi.API.dll',
    'EducationalPlatform.Morabbi.API.exe',
    'EducationalPlatform.Morabbi.API.pdb',
    'EducationalPlatform.Morabbi.API.runtimeconfig.json',
    'EducationalPlatform.Morabbi.API.staticwebassets.endpoints.json',
    'EducationalPlatform.Morabbi.Application.dll',
    'EducationalPlatform.Morabbi.Application.pdb',
    'EducationalPlatform.Morabbi.Domain.dll',
    'EducationalPlatform.Morabbi.Domain.pdb',
    'EducationalPlatform.Morabbi.Infrastructure.dll',
    'EducationalPlatform.Morabbi.Infrastructure.pdb'
)

$root = "ftp://$Host_/$RemoteRoot"
$auth = "$($User):$($Pass)"

function Invoke-Curl([string[]]$args_) {
    $out = & curl.exe @args_ 2>&1
    $code = $LASTEXITCODE
    if ($code -ne 0 -and $out) { $out | Select-Object -First 3 | ForEach-Object { Write-Host ("  curl[{0}]: {1}" -f $code, $_) } }
    return $code
}

function Get-RemoteListText([string]$rel) {
    # .NET FtpWebRequest روی این سرور وصل نمی‌شود (احتمال اجبار TLS) — Python ftplib تست‌شده است
    $py = @"
from ftplib import FTP
import os
f = FTP()
f.connect('$Host_', timeout=60)
f.login('$User', os.environ['MORABBI_FTP_PASS'])
f.retrlines('LIST $rel', print)
f.quit()
"@
    $env:MORABBI_FTP_PASS = $Pass
    $out = $py | python -
    Remove-Item Env:MORABBI_FTP_PASS -ErrorAction SilentlyContinue
    if ($LASTEXITCODE -ne 0) { throw "LIST پایثون برای $rel ناموفق (rc=$LASTEXITCODE)" }
    return ($out -join "`n")
}

Write-Host "=== مرحله ۱: تغییرنام فایل‌های موجود به .old1 (Python RNFR/RNTO) ==="
$remoteNames = @{}
foreach ($line in ((Get-RemoteListText $RemoteRoot) -split "`r?`n")) {
    $t = $line.Trim()
    if ($t -match '^\d\d-\d\d-\d{2,4}\s+\d\d:\d\d[AP]M\s+(\d+)\s+(.+)$') { $remoteNames[$Matches[2].Trim()] = [int64]$Matches[1] }
}
foreach ($n in $files) {
    if (-not $remoteNames.ContainsKey($n)) { Write-Host "  skip rename ($n روی سرور نیست)"; continue }
    $p = python (Join-Path $PSScriptRoot 'ftp-rename.py') --host $Host_ --root $RemoteRoot --from $n --to "$n.$Suffix" 2>&1
    $rc = $LASTEXITCODE
    $p | ForEach-Object { Write-Host "  $_" }
    if ($rc -ne 0) { throw "rename ناکام برای $n — دیپلوی متوقف شد (چیزی آپلود نشده)." }
    Start-Sleep -Milliseconds 400
}

Write-Host "=== مرحله ۲: آپلود فایل‌های جدید (curl STOR) ==="
foreach ($n in $files) {
    $local = Join-Path $LocalDir $n
    if (-not (Test-Path $local)) { throw "فایل محلی وجود ندارد: $local" }
    $size = (Get-Item $local).Length
    $code = Invoke-Curl @('-sS', '--ftp-pasv', '--ftp-create-dirs', '--connect-timeout', '30', '--max-time', '1800', '-T', $local, "$root/$n", '-u', $auth)
    if ($code -eq 0) { Write-Host "  upload ${n} ($size bytes) : OK" } else { Write-Host "  upload ${n} : FAIL($code)" }
    if ($code -ne 0) { throw "آپلود ناکام برای $n — rollback: .old1ها را برمی‌گردان." }
    Start-Sleep -Milliseconds 400
}

Write-Host "=== مرحله ۳: راستی‌آزمایی اندازه‌های دوری (.NET LIST) ==="
$listing = Get-RemoteListText $RemoteRoot
$mismatch = 0
foreach ($n in $files) {
    $size = (Get-Item (Join-Path $LocalDir $n)).Length
    $remoteSize = $null
    foreach ($line in ($listing -split "`r?`n")) {
        $t = $line.Trim()
        if ($t -match '^\d\d-\d\d-\d{2,4}\s+\d\d:\d\d[AP]M\s+(\d+)\s+(.+)$') {
            if ($Matches[2].Trim() -eq $n) { $remoteSize = [int64]$Matches[1]; break }
        }
    }
    if ($null -eq $remoteSize) { Write-Host "  MISSING دوری: $n"; $mismatch++; continue }
    if ($remoteSize -ne $size) { Write-Host "  SIZE MISMATCH ${n} local=$size remote=$remoteSize"; $mismatch++ } else { Write-Host "  ok ${n} ($remoteSize)" }
}
if ($mismatch -gt 0) { throw "$mismatch فایل با اندازهٔ نامانند — web.config لمس نشده و اپ هنوز با کد قدیمی کار می‌کند." }

Write-Host "=== مرحله ۴: لمس web.config (آپلود مجدد همان فایل بکاپ‌شده) برای restart اپ ==="
if (-not (Test-Path $WebConfig)) { throw "فایل web.config یافت نشد: $WebConfig — آپلودش نکنید؛ دستی لمس کنید (بکاپ همین دیپلوی را بدهید)." }
$code = Invoke-Curl @('-sS', '--ftp-pasv', '--connect-timeout', '30', '--max-time', '600', '-T', $WebConfig, "$root/web.config", '-u', $auth)
if ($code -eq 0) { Write-Host '  web.config touch : OK' } else { Write-Host "  web.config touch : FAIL($code)" }

Write-Host "=== DEPLOY DONE: health و canary را جداگانه چک کن ==="
