@echo off
setlocal
set "ROOT=%~dp0.."
cd /d "%ROOT%"
echo Building DEX MCP Server...
echo [1/3] Building shared package...
npm.cmd run build --workspace=packages/shared
if errorlevel 1 (echo [ERROR] shared build failed & exit /b 1)
echo [2/3] Building server...
npm.cmd run build --workspace=apps/server
if errorlevel 1 (echo [ERROR] server build failed & exit /b 1)
echo [3/3] Building dashboard...
npm.cmd run build --workspace=apps/dashboard
if errorlevel 1 (echo [ERROR] dashboard build failed & exit /b 1)
echo Building website...
npm.cmd run build --workspace=apps/website
if errorlevel 1 (echo [ERROR] website build failed & exit /b 1)
echo ================================================================
echo Build complete.
echo ================================================================
