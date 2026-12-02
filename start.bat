@echo off
setlocal enabledelayedexpansion

echo ==================================================
echo   CampusPass - One-Click Docker Launcher (Windows)
echo ==================================================
echo.

where docker >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Docker is not installed or not in PATH.
  echo Please install Docker Desktop for Windows and try again.
  pause
  exit /b 1
)

docker info >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Docker Desktop is not running.
  echo Please start Docker Desktop, wait until it says "Engine running", then run start.bat again.
  pause
  exit /b 1
)

if not exist ".env" (
  if exist ".env.example" (
    echo [Setup] Creating .env from .env.example...
    copy /Y ".env.example" ".env" >nul
  )
)

docker compose version >nul 2>nul
if errorlevel 1 (
  set "COMPOSE_CMD=docker-compose"
) else (
  set "COMPOSE_CMD=docker compose"
)

echo [1/3] Building and starting Postgres, API server, and Web client...
%COMPOSE_CMD% up -d --build
if errorlevel 1 (
  echo.
  echo [ERROR] Failed to start containers. See logs above.
  pause
  exit /b 1
)

echo [2/3] Waiting for CampusPass API and Frontend to become ready...
set /a TRIES=0
:WAIT_LOOP
set /a TRIES+=1
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:5000/api/health' -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>nul
if not errorlevel 1 goto READY
if %TRIES% GEQ 45 (
  echo [WARNING] Server took longer than expected to respond. Check logs with: %COMPOSE_CMD% logs -f
  goto OPEN_BROWSER
)
timeout /t 2 /nobreak >nul
goto WAIT_LOOP

:READY
echo [3/3] CampusPass is LIVE!
echo.
echo   Frontend:  http://localhost:5173
echo   API:       http://localhost:5000/api/health
echo   Demo Login: One-click buttons on the Sign In page
echo.

:OPEN_BROWSER
start "" "http://localhost:5173"
echo Press any key to close this launcher window (containers keep running in background)...
pause >nul
