@echo off
cd /d "%~dp0"
if exist "runtime\Scout.exe" (
  start "" "runtime\Scout.exe" .
  exit /b
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo Setting up Scout. This requires Node.js 22.12 or newer and an internet connection.
  call npm.cmd ci --ignore-scripts --no-audit --no-fund || goto failed
  node node_modules\electron\install.js || goto failed
)
if not exist "node_modules\electron\dist\Scout.exe" copy /y "node_modules\electron\dist\electron.exe" "node_modules\electron\dist\Scout.exe" >nul || goto failed
start "" "node_modules\electron\dist\Scout.exe" .
exit /b
:failed
echo Could not install Scout. Check Node.js and your network connection.
pause
exit /b 1

