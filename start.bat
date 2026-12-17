@echo off
setlocal
pushd "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 20.19+ or 22.12+, then reopen this window.
  popd
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found. Install Node.js with npm, then reopen this window.
  popd
  exit /b 1
)

if not exist "node_modules\.bin\vite.cmd" (
  echo Dependencies are missing. Run setup.bat first.
  popd
  exit /b 1
)

if not exist "server\node_modules\express\package.json" (
  echo API dependencies are missing. Run setup.bat first.
  popd
  exit /b 1
)

echo Starting Daymark demo. Open http://localhost:5173 when Vite is ready.
echo Demo data is temporary and will be removed when this window is closed.
call npm run demo
set "start_result=%errorlevel%"
popd
exit /b %start_result%
