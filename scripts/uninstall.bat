@echo off
setlocal EnableDelayedExpansion
set "ROOT=%~dp0.."
cd /d "%ROOT%"
echo ================================================================
echo DEX MCP Server — Uninstaller
echo ================================================================
echo.
echo WARNING: This will remove DEX application files.
echo User data (project memory, user projects, logs, backups) is PRESERVED.
echo.
set /p KEEP_DATA="Keep user data? (data/logs/backups) [Y/n]: "
if /i "!KEEP_DATA!"=="n" (
  echo Removing data directory...
  if exist "%APPDATA%\DEX-MCP-Server\data" rmdir /s /q "%APPDATA%\DEX-MCP-Server\data"
  if exist "%APPDATA%\DEX-MCP-Server\logs" rmdir /s /q "%APPDATA%\DEX-MCP-Server\logs"
  if exist "%APPDATA%\DEX-MCP-Server\backups" rmdir /s /q "%APPDATA%\DEX-MCP-Server\backups"
) else (
  echo [PRESERVED] User data kept at %APPDATA%\DEX-MCP-Server
)
echo.
echo Removing DEX configuration entry from OpenCode...
set "OCODE_CFG=%USERPROFILE%\.config\opencode\opencode.json"
if exist "!OCODE_CFG!" (
  node -e "
const fs=require('fs');const p=process.env.OCODE_CFG;try{const c=JSON.parse(fs.readFileSync(p,'utf8'));if(c.mcp&&c.mcp.servers&&c.mcp.servers['dex-mcp-server']){delete c.mcp.servers['dex-mcp-server'];fs.writeFileSync(p,JSON.stringify(c,null,2)+'\n');console.log('[OK] DEX entry removed from OpenCode config')}else{console.log('[OK] No DEX entry in OpenCode config')}catch(e){console.log('[WARN] Could not update OpenCode config: '+e.message)}}
" || echo [WARN] OpenCode config update failed
) else (
  echo [INFO] OpenCode config not found
)
echo.
echo Removing DEX application files...
set /p REMOVE_APP="Remove application files? [Y/n]: "
if /i "!REMOVE_APP!"!="n" (
  cd /d "%ROOT%.."
  cd ..
  rd /s /q "%~dp0.." 2>nul
  echo [OK] Application files removed
) else (
  echo [KEPT] Application files kept
)
echo.
echo ================================================================
echo Uninstall complete
echo ================================================================
echo User data preserved at: %APPDATA%\DEX-MCP-Server
echo OpenCode other entries preserved.
echo ================================================================
pause
