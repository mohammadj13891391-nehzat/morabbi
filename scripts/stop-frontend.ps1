<#
.SYNOPSIS
    Stops the Morabbi frontend dev server (anything listening on :4210).
    Used by the pre-push hook: `ng serve` and `npm run build` cannot run
    concurrently (they deadlock the build), so the serve process is parked
    for the duration of the build check.
#>
$conns = Get-NetTCPConnection -LocalPort 4210 -State Listen -ErrorAction SilentlyContinue
if ($conns) {
    $pids = @($conns | Select-Object -ExpandProperty OwningProcess -Unique)
    foreach ($p in $pids) {
        Write-Output "Stopping frontend PID $p (port 4210)"
        Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
    }
    Start-Sleep -Seconds 2
} else {
    Write-Output "Nothing listening on 4210 - already stopped"
}

$left = Get-NetTCPConnection -LocalPort 4210 -State Listen -ErrorAction SilentlyContinue
if ($left) {
    # The listening socket may be a child (ng serve spawns node children);
    # kill the whole process tree of whatever still holds the port.
    foreach ($p in @($left | Select-Object -ExpandProperty OwningProcess -Unique)) {
        try {
            $proc = Get-Process -Id $p -ErrorAction Stop
            $parent = Get-CimInstance Win32_Process -Filter "ProcessId=$p" -ErrorAction SilentlyContinue
            if ($parent) {
                Get-CimInstance Win32_Process -Filter "ParentProcessId=$($parent.ProcessId)" -ErrorAction SilentlyContinue |
                    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
            }
            Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
        } catch { }
    }
    Start-Sleep -Seconds 2
}

$left2 = Get-NetTCPConnection -LocalPort 4210 -State Listen -ErrorAction SilentlyContinue
if ($left2) {
    Write-Output "ERROR: port 4210 still listening after stop attempt"
    exit 1
}
Write-Output "Frontend stopped (port 4210 free)"
exit 0
