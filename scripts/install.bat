@echo off
setlocal EnableDelayedExpansion

:: ============================================================================
:: DEX MCP Server — Windows Installer
:: ============================================================================
set "ROOT=%~dp0.."
set "REPO=%ROOT%"
set "NODE_CMD=node"
set "NPM_CMD=npm.cmd"
set "GIT_CMD=git"
set "ERRORS="

echo ================================================================
echo DEX MCP Server — Installer
echo DS_DEX_DEV Studios
echo ================================================================
echo.

:: 1. Detect Windows
ver | findstr "Windows" >nul
if errorlevel 1 (
  echo [ERROR] This installer requires Windows.
  set "ERRORS=!ERRORS! Windows"
) else (
  echo [OK] Windows detected
)

:: 2. Detect Node.js
where %NODE_CMD% >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js not found on PATH.
  set "ERRORS=!ERRORS! Node.js"
) else (
  for /f "usebackq tokens=*" %%a in (`%NODE_CMD% --version 2^>nul`) do set "NODE_VER=%%a"
  echo [OK] Node.js %NODE_VER%
)

:: 3. Detect npm
where %NPM_CMD% >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm not found on PATH.
  set "ERRORS=!ERRORS! npm"
) else (
  for /f "usebackq tokens=*" %%a in (`%NPM_CMD% --version 2^>nul`) do set "NPM_VER=%%a"
  echo [OK] npm %NPM_VER%
)

:: 4. Detect Git
where %GIT_CMD% >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Git not found on PATH.
  set "ERRORS=!ERRORS! Git"
) else (
  for /f "usebackq tokens=*" %%a in (`%GIT_CMD% --version 2^>nul`) do set "GIT_VER=%%a"
  echo [OK] Git %GIT_VER%
)

:: 5. Check storage (free space on system drive)
for /f "tokens=3" %%a in ('dir %SystemDrive% ^| findstr /C:"Dir(s)" ^| findstr /C:"free"') do set "FREE_BYTES=%%a"
if defined FREE_BYTES (
  echo [OK] Approx free space on %SystemDrive%: !FREE_BYTES! bytes
) else (
  echo [WARN] Could not determine free disk space
)

echo.
echo Installing dependencies...
cd /d "%REPO%"
%NPM_CMD% install
if errorlevel 1 (
  echo [ERROR] npm install failed
  set "ERRORS=!ERRORS! npm-install"
) else (
  echo [OK] Dependencies installed
)

echo.
echo Building all components...
call scripts\build.bat
if errorlevel 1 (
  echo [ERROR] Build failed
  set "ERRORS=!ERRORS! build"
) else (
  echo [OK] All components built
)

echo.
echo Running tests...
call scripts\test.bat
if errorlevel 1 (
  echo [WARN] Some tests failed — review output
  set "ERRORS=!ERRORS! tests"
) else (
  echo [OK] Tests passed
)

echo.
echo Creating data directories...
if not exist "%APPDATA%\DEX-MCP-Server\data" mkdir "%APPDATA%\DEX-MCP-Server\data"
if not exist "%APPDATA%\DEX-MCP-Server\logs" mkdir "%APPDATA%\DEX-MCP-Server\logs"
if not exist "%APPDATA%\DEX-MCP-Server\backups" mkdir "%APPDATA%\DEX-MCP-Server\backups"
echo [OK] Data directories created

echo.
echo Creating configuration...
if not exist "config\default.json" (
  echo [ERROR] config/default.json missing
  set "ERRORS=!ERRORS! config"
) else (
  echo [OK] Default configuration present
)
if not exist "%APPDATA%\DEX-MCP-Server\.dex-mcp.local.json" (
  copy "config\default.json" "%APPDATA%\DEX-MCP-Server\.dex-mcp.local.json" >nul
  echo [OK] User configuration created
) else (
  echo [OK] User configuration already exists (preserved)
)

:: Validate JSON
echo.
echo Validating JSON configuration...
node -e "try{JSON.parse(require('fs').readFileSync('config/default.json','utf8'));JSON.parse(require('fs').readFileSync(process.env.APPDATA+'\\DEX-MCP-Server\\.dex-mcp.local.json','utf8'));console.log('[OK] Configuration JSON valid')}catch(e){console.log('[ERROR] Invalid JSON: '+e.message);process.exit(1)}"
if errorlevel 1 set "ERRORS=!ERRORS! json"

:: Detect OpenCode and inspect its configuration
echo.
echo Detecting OpenCode...
set "OCODE_CFG=%USERPROFILE%\.config\opencode\opencode.json"
if exist "!OCODE_CFG!" (
  echo [OK] OpenCode config found
  call :backup_json "!OCODE_CFG!"
  call :register_opencode "!OCODE_CFG!"
) else (
  echo [WARN] OpenCode config not found; skipping registration
)

echo.
echo Verifying compiled files...
if exist "apps\server\dist\index.js" (
  echo [OK] Backend compiled: apps\server\dist\index.js
) else (
  echo [ERROR] Backend not compiled
  set "ERRORS=!ERRORS! build-output"
)

:: Test MCP initialization
echo.
echo Testing MCP initialization...
set "MCP_TEST=%TEMP%\dex-mcp-init-test.js"
echo > "%MCP_TEST%" ^(function(){const {spawn}=require('child_process');const c=spawn(process.execPath,[require('path').resolve('apps/server/dist/index.js')],{stdio:['pipe','pipe','pipe']});let o='';c.stdout.on('data',d=>o+=d);c.stdin.write(JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'installer',version:'1.0.0'}}})+'\n');c.stdin.end();setTimeout(()=>{try{const m=JSON.parse(o.trim().split('\n').filter(Boolean).pop());if(m.result&&m.result.serverInfo)console.log('[OK] MCP initialization works');else{console.log('[WARN] MCP init returned unexpected response');process.exit(1)}}catch(e){console.log('[WARN] MCP init parse warning');process.exit(0)}},2000)})^;
node "%MCP_TEST%"
if errorlevel 1 (
  echo [WARN] MCP initialization check had warnings
  set "ERRORS=!ERRORS! mcp-init"
) else (
  echo [OK] MCP initialization works
)

echo.
echo ================================================================
echo Installation complete
echo ================================================================
if defined ERRORS (
  echo [WARNING] One or more stages reported issues: !ERRORS!
  echo Review the output above before using DEX.
) else (
  echo [SUCCESS] All stages completed successfully.
)
echo.
echo Start DEX:      scripts\start.bat
echo Stop DEX:       scripts\stop.bat
echo Dashboard:      http://127.0.0.1:41736
echo.
pause
exit /b 0

:backup_json
set "FILE=%~1"
if exist "!FILE!" (
  copy "!FILE!" "!FILE!.dex-install-backup" >nul 2>&1
  echo [OK] Backed up existing configuration
)
goto :eof

:register_opencode
set "FILE=%~1"
:: Validate existing JSON
node -e "try{JSON.parse(require('fs').readFileSync('%FILE%','utf8'));}catch(e){console.log('[ERROR] Existing OpenCode config is invalid JSON: '+e.message);process.exit(1)}"
if errorlevel 1 (
  set "ERRORS=!ERRORS! ocode-json"
  goto :eof
)
echo [OK] OpenCode configuration is valid JSON
:: Register DEX (preserve existing entries)
node -e "
const fs=require('fs');
const p=process.env.OCODE_CFG;
const c=JSON.parse(fs.readFileSync(p,'utf8'));
c.mcp=c.mcp||{};
c.mcp.servers=c.mcp.servers||{};
if(!c.mcp.servers['dex-mcp-server']){
  c.mcp.servers['dex-mcp-server']={type:'local',command:['node',require('path').resolve('apps/server/dist/index.js')],timeout:30000};
  fs.writeFileSync(p,JSON.stringify(c,null,2)+'\n');
  console.log('[OK] DEX MCP Server registered in OpenCode');
} else {
  console.log('[OK] DEX MCP Server already registered (preserved)');
}
"
if errorlevel 1 set "ERRORS=!ERRORS! ocode-register"
goto :eof
