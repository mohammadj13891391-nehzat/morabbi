# Index all reference books (E:\ + D:\) into Meilisearch, page by page.
# Usage:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\index-books.ps1
# Optional params: -Api http://localhost:3010 -Phone 09120000001 -Password password123 -Take 10 -Source bihar
param(
    [string]$Api = "http://localhost:3010",
    [string]$Phone = "09120000001",
    [string]$Password = "password123",
    [int]$Take = 10,
    [string]$Source = ""
)

$ErrorActionPreference = "Stop"

$login = Invoke-RestMethod "$Api/api/auth/local" -Method Post -ContentType "application/json" `
    -Body (@{ phone = $Phone; password = $Password } | ConvertTo-Json)
$headers = @{ Authorization = "Bearer $($login.token)" }

$skip = 0
$total = 0
for ($round = 0; $round -lt 1000; $round++) {
    $url = "$Api/api/admin/meili-index?scope=books&skip=$skip&take=$Take"
    if ($Source -ne "") { $url += "&source=$Source" }
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $r = Invoke-RestMethod $url -Method Post -Headers $headers
    $sw.Stop()

    $total += $r.bookChunks
    Write-Host ("skip={0} booksIndexed={1} chunks={2} ({3} ms)" -f $skip, $r.booksIndexed, $r.bookChunks, $sw.ElapsedMilliseconds)

    if ($r.booksIndexed -eq 0) { break }
    $skip = $r.nextSkip
    if ($skip -ge $r.totalBooks) {
        Write-Host ("DONE: totalBooks={0}, totalChunks={1}" -f $r.totalBooks, $total)
        break
    }
}
