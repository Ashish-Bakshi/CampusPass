#!/usr/bin/env bash
set -euo pipefail

if ! command -v docker >/dev/null 2>&1; then
  echo "[ERROR] Docker is not installed."
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "[ERROR] Docker daemon is not running. Start Docker Desktop and try again."
  exit 1
fi

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
fi

if docker compose version >/dev/null 2>&1; then
  COMPOSE_CMD="docker compose"
else
  COMPOSE_CMD="docker-compose"
fi

echo "[CampusPass] Building and starting containers..."
$COMPOSE_CMD up -d --build

echo "[CampusPass] Waiting for API healthcheck..."
for _ in $(seq 1 45); do
  if curl -fsS http://localhost:5173/api/health >/dev/null 2>&1; then
    echo "[CampusPass] Ready at http://localhost:5173"
    exit 0
  fi
  sleep 2
done

echo "[CampusPass] Containers started; check '$COMPOSE_CMD logs -f' if still warming up."
