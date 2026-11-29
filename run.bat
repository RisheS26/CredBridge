@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 server.py
  exit /b
)
where python >nul 2>nul
if %errorlevel%==0 (
  python server.py
  exit /b
)
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe" (
  "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe" server.py
  exit /b
)
echo Python 3 is required. Install Python 3, then run this file again.
pause
