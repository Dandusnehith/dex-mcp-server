# DEX MCP Server — Setup Wizard (PowerShell)
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host " DEX MCP Server — Setup Wizard" -ForegroundColor Cyan
Write-Host " DS_DEX_DEV Studios" -ForegroundColor Cyan
Write-Host "================================================================"
Write-Host ""

# 1. Detect Windows
$os = Get-WmiObject Win32_OperatingSystem
if ($os.Name -notlike "*Windows 11*") {
  Write-Warning "This installer targets Windows 11. Detected: $($os.Name)"
}
Write-Host "[OK] Windows: $($os.Caption) $($os.Version) ($($os.OSArchitecture))"

# 2. Detect Node.js / npm / Git
function Test-Cmd($name) { return (Get-Command $name -ErrorAction SilentlyContinue) -ne $null }
$node = Get-Command node -ErrorAction SilentlyContinue
$npm  = Get-Command npm.cmd -ErrorAction SilentlyContinue
$git  = Get-Command git -ErrorAction SilentlyContinue
if (-not $node) { Write-Error "Node.js not found"; exit 1 } else { Write-Host "[OK] Node.js $($node.Version)" }
if (-not $npm)  { Write-Error "npm not found"; exit 1 }      else { Write-Host "[OK] npm $($npm.Version)" }
if (-not $git)  { Write-Error "Git not found"; exit 1 }        else { Write-Host "[OK] Git" }

# 3. Disk space
$drive = Get-PSDrive C
Write-Host "[OK] Free space on C: $([math]::Round($drive.Free/1GB,2)) GB"

# 4. Run the batch installer
$repoRoot = (Get-Item $PSScriptRoot).Parent.FullName
Write-Host "`nRunning installer..."
& "$repoRoot\scripts\install.bat"
if ($LASTEXITCODE -ne 0) { Write-Error "Installer returned errors"; exit $LASTEXITCODE }

Write-Host "`n================================================================" -ForegroundColor Green
Write-Host " Setup complete." -ForegroundColor Green
Write-Host " Start DEX:      $repoRoot\scripts\start.bat" -ForegroundColor Green
Write-Host " Dashboard:      http://127.0.0.1:41736" -ForegroundColor Green
Write-Host "================================================================" -ForegroundColor Green
