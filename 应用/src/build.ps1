Push-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
try {
    if (Test-Path -LiteralPath '.\一键启动.cmd') { & '.\一键启动.cmd' --build }
    else { & '..\一键启动.cmd' --build }
    if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
} finally { Pop-Location }
