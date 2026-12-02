@echo off
setlocal

docker compose version >nul 2>nul
if errorlevel 1 (
  set "COMPOSE_CMD=docker-compose"
) else (
  set "COMPOSE_CMD=docker compose"
)

echo Resetting CampusPass database volume and rebuilding...
%COMPOSE_CMD% down -v
%COMPOSE_CMD% up -d --build
echo Done. Open http://localhost:5173 once containers are healthy.
pause
