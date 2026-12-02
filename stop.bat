@echo off
setlocal

docker compose version >nul 2>nul
if errorlevel 1 (
  set "COMPOSE_CMD=docker-compose"
) else (
  set "COMPOSE_CMD=docker compose"
)

echo Stopping CampusPass containers...
%COMPOSE_CMD% down
echo Done.
pause
