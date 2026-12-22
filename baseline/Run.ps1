$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
function Invoke-ProjectFlowNpm {
    & npm.cmd @args
    if ($LASTEXITCODE -ne 0) { throw "npm failed: $args" }
}
if ([int](& node.exe -p "process.versions.node.split('.')[0]") -lt 24) { throw 'Install Node 24 LTS first.' }
if (!(Test-Path lab/package-lock.json) -or !(Test-Path lab/package.json)) {
    throw 'Measurement tools require a reviewed lab pair. See the repository README.'
}
if (Test-Path results) { throw 'Move the previous results directory first.' }
New-Item -ItemType Directory -Path results | Out-Null
Invoke-ProjectFlowNpm run test:offline
foreach ($folder in @('.', 'lab')) {
    Push-Location $folder
    try {
        Invoke-ProjectFlowNpm ci --ignore-scripts --no-audit
    } finally { Pop-Location }
}
Copy-Item package-lock.json results
Copy-Item lab/package-lock.json results/lab-lock.json
Invoke-ProjectFlowNpm test
Invoke-ProjectFlowNpm run build
$server = Start-Process -FilePath node.exe -ArgumentList 'node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort' -PassThru -NoNewWindow
try {
    Start-Sleep -Seconds 3
    if ($server.HasExited) { throw 'Preview failed. Check port 4173.' }
    & node.exe lab/record.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Chrome capture failed.' }
    foreach ($n in 1..3) {
        & .\lab\node_modules\.bin\lighthouse.cmd http://127.0.0.1:4173/ --no-enable-error-reporting --preset=desktop --only-categories=performance --output=html --output=json "--output-path=./results/lh-$n" --chrome-flags=--headless
        if ($LASTEXITCODE -ne 0) { throw 'Lighthouse failed.' }
    }
} finally { if (!$server.HasExited) { $server.Kill() } }
Compress-Archive -Path results -DestinationPath results.zip
