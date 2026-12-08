@echo off
setlocal
set "ROOT=%~dp0.."
cd /d "%ROOT%"
echo ================================================================
echo DEX MCP Server — Diagnostics
echo ================================================================
echo.
echo [1] Detecting tools...
where node >nul 2>&1 && echo OK: node || echo MISSING: node
where npm.cmd >nul 2>&1 || echo MISSING: npm
where git >nul 2>&1 || echo MISSING: git
where python >nul 2>&1 || echo MISSING: python
where cmake >nul 2>&1 || echo MISSING: cmake
where java >nul 2>&1 || echo MISSING: java
where gradle >nul 2>&1 || echo MISSING: gradle
echo.
echo [2] Configuration...
if exist "config\default.json" (echo OK: config/default.json) else echo MISSING: config/default.json
node -e "try{JSON.parse(require('fs').readFileSync('config/default.json','utf8'));console.log('OK: default.json valid JSON')}catch(e){console.log('ERROR: default.json invalid: '+e.message)}"
echo.
echo [3] Compiled files...
if exist "apps\server\dist\index.js" (echo OK: server compiled) else echo MISSING: server compiled
if exist "apps\dashboard\dist\index.html" (echo OK: dashboard built) else echo MISSING: dashboard built
if exist "apps\website\dist\index.html" (echo OK: website built) else echo MISSING: website built
echo.
echo [4] Database...
if exist "%APPDATA%\DEX-MCP-Server\data\dex-mcp.db" (
  echo OK: database exists
  node -e "const Database=require('better-sqlite3');const d=new Database(process.env.APPDATA+'\\DEX-MCP-Server\\data\\dex-mcp.db');try{const r=d.prepare('PRAGMA integrity_check').get();console.log(r.integrity_check==='ok'?'OK: database integrity':'ERROR: integrity failed')}catch(e){console.log('ERROR: '+e.message)}d.close()"
) else echo INFO: database not yet created
echo.
echo [5] MCP initialization...
node -e "const {spawn}=require('child_process');const c=spawn(process.execPath,[require('path').resolve('apps/server/dist/index.js')],{stdio:['pipe','pipe','pipe']});let o='';c.stdout.on('data',d=>o+=d);c.stdin.write(JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'diagnose',version:'1.0.0'}}})+'\n');c.stdin.end();setTimeout(()=>{try{const m=JSON.parse(o.trim().split('\n').filter(Boolean).pop());console.log(m.result&&m.result.serverInfo?'OK: MCP initialized':'WARN: unexpected')}catch(e){console.log('WARN: parse warning')}},1500)"
echo.
echo ================================================================
echo Diagnostics complete.
echo ================================================================
