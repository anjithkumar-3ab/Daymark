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

call npm run setup
set "setup_result=%errorlevel%"
popd

if not "%setup_result%"=="0" (
  echo Setup failed. Review the npm output above and try again.
  exit /b %setup_result%
)

echo Setup complete. Run start.bat to launch the Daymark demo.
exit /b 0
