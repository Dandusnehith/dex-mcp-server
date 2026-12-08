@echo off
setlocal
set "ROOT=%~dp0.."
cd /d "%ROOT%"
echo Stopping DEX MCP Server...
powershell -NoProfile -Command "Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*dex*' -or ($_.MainWindowTitle -like '*node*' -and $true) } | Stop-Process -Force" >nul 2>&1
echo DEX MCP Server stop requested.
if exist "%TEMP%\dex-mcp-server.pid" del "%TEMP%\dex-mcp-server.pid" >nul 2>&1
pause
