@echo off
setlocal enabledelayedexpansion

echo [Step 1] Find process using port 5000...
REM Shows active listeners/connections for port 5000 in Windows.
REM Command requested: netstat -ano ^| findstr :5000
netstat -ano | findstr :5000

REM Parse PIDs from netstat output and kill each one.
for /f "tokens=5" %%P in ('netstat -ano ^| findstr :5000') do (
  echo [Step 2] Killing PID %%P...
  REM Command requested: taskkill /PID <pid> /F
  taskkill /PID %%P /F
)

echo [Done] Port 5000 cleanup attempt finished.
echo If no process was found, nothing was killed.
endlocal
