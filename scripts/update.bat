@echo off
setlocal
set "ROOT=%~dp0.."
cd /d "%ROOT%"
echo ================================================================
echo DEX MCP Server — Update
echo ================================================================
echo.
echo [1] Backing up configuration...
if exist "%USERPROFILE%\.config\opencode\opencode.json" copy "%USERPROFILE%\.config\opencode\opencode.json" "%USERPROFILE%\.config\opencode\opencode.json.dex-update-backup" >nul 2>&1
echo [2] Pulling latest source...
git -C "%ROOT%" pull --ff-only
if errorlevel 1 (echo [WARN] git pull failed — continue with local source) else echo [OK] source updated
echo [3] Installing dependencies...
npm.cmd install
echo [4] Building...
call scripts\build.bat
if errorlevel 1 (echo [ERROR] build failed & exit /b 1)
echo [5] Running tests...
call scripts\test.bat
echo.
echo Update complete. Restart DEX with scripts\start.bat.
echo ================================================================
