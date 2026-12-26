@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe python -m venv .venv
if errorlevel 1 goto fail
.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
if errorlevel 1 goto fail
if not exist node_modules call npm ci
if errorlevel 1 goto fail
if not exist backend\.env copy backend\.env.example backend\.env
start "Duiying backend" cmd /k "cd backend && ..\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000"
call npm run dev
exit /b
:fail
pause
