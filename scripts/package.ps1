$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $projectRoot
try {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
    npm test
    if ($LASTEXITCODE -ne 0) { throw 'Tests failed' }
    New-Item -ItemType Directory -Path (Join-Path $projectRoot 'release') -Force | Out-Null
    $releaseArchive = Join-Path $projectRoot 'release\church-os-hostinger.zip'
    $included = @('src', 'public', 'dist', 'server\index.js', 'server\care.js', 'tests', 'scripts\smoke.mjs', 'scripts\package.ps1', 'package.json', 'package-lock.json', 'vite.config.js', 'index.html', 'README.md', 'DEPLOYMENT.md', 'TEST-REPORT.md', 'CARE-RESEARCH.md', '.env.example')
    tar -a -c -f $releaseArchive @included
    if ($LASTEXITCODE -ne 0) { throw 'Archive creation failed' }
    Write-Output $releaseArchive
} finally {
    Pop-Location
}
