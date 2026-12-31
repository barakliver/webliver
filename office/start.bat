@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is missing. Install it from nodejs.org & pause & exit /b 1)
if not exist node_modules\three call npm install
start "" /min cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:4317"
node server.js
pause
