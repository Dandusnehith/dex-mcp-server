@echo off
setlocal
set "ROOT=%~dp0.."
cd /d "%ROOT%"
echo Running DEX MCP Server test suite...
npm.cmd test
if errorlevel 1 (
  echo [ERROR] Tests failed.
  exit /b 1
) else (
  echo [OK] Tests passed.
)
