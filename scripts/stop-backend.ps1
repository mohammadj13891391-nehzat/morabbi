<#
.SYNOPSIS
    Stops the Morabbi backend (anything listening on :3010). Used by the
    pre-push hook so `dotnet test` can build without DLL locks.
#>
$conns = Get-NetTCPConnection -LocalPort 3010 -State Listen -ErrorAction SilentlyContinue
if ($conns) {
    $pids = @($conns | Select-Object -ExpandProperty OwningProcess -Unique)
    foreach ($p in $pids) {
        Write-Output "Stopping backend PID $p (port 3010)"
        Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
    }
    Start-Sleep -Seconds 2
} else {
    Write-Output "Nothing listening on 3010 - already stopped"
}

$left = Get-NetTCPConnection -LocalPort 3010 -State Listen -ErrorAction SilentlyContinue
if ($left) {
    Write-Output "ERROR: port 3010 still listening after stop attempt"
    exit 1
}
Write-Output "Backend stopped (port 3010 free)"
exit 0
