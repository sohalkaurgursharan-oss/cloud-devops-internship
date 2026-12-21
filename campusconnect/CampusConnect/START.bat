@echo off
cd /d "%~dp0"
echo.
echo  CampusConnect - one-command launcher
echo  Installing dependencies (if needed), building, and starting the server...
echo.
call npm start
if errorlevel 1 (
  echo.
  echo  CampusConnect failed to start. See the messages above.
  pause
)
