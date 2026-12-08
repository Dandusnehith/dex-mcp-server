@echo off
setlocal EnableDelayedExpansion
set "ROOT=%~dp0.."
set "PIDFILE=%TEMP%\dex-mcp-server.pid"
cd /d "%ROOT%"
if not exist "apps\server\dist\index.js" (
  echo Backend not compiled. Run scripts\build.bat first.
  exit /b 1
)
if exist "%PIDFILE%" (
  for /f %%p in (%PIDFILE%) do (
    tasklist /FI "PID eq %%p" /FO CSV | findstr %%p >nul 2>&1 && (
      echo DEX MCP Server is already running (PID %%p).
      exit /b 0
    )
  )
)
echo Starting DEX MCP Server...
start "" /b node apps\server\dist\index.js >"%TEMP%\dex-mcp-server.log" 2>&1
echo !TIME! > "%PIDFILE%"
echo Started. Logs: %TEMP%\dex-mcp-server.log
echo Dashboard: http://127.0.0.1:41736
echo Run scripts\stop.bat to stop.
