$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    if (-not (Get-Command node.exe -ErrorAction SilentlyContinue) -or
        -not (Get-Command npm.cmd -ErrorAction SilentlyContinue) -or
        [version](node.exe -p 'process.versions.node') -lt [version]'22.12.0') {
        throw 'Install Node.js 22.12+ with npm (winget install --id OpenJS.NodeJS.LTS --exact --source winget), reopen PowerShell and rerun setup.'
    }
    npm.cmd ci --include=dev --include=optional --ignore-scripts --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
    npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
    npm.cmd test
    if ($LASTEXITCODE -ne 0) { throw 'Tests failed.' }
    Write-Host 'Ready. Open docs\index.html in a browser.'
} finally {
    Pop-Location
}
