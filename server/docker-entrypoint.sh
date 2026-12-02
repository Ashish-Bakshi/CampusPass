#!/bin/sh
set -e

echo "[CampusPass] Applying Prisma database migrations..."
MAX_RETRIES=10
RETRY=0
until npx prisma migrate deploy; do
  RETRY=$((RETRY + 1))
  if [ "$RETRY" -ge "$MAX_RETRIES" ]; then
    echo "[CampusPass] Failed to apply Prisma migrations after $MAX_RETRIES attempts."
    exit 1
  fi
  echo "[CampusPass] Waiting for PostgreSQL to accept migrations (attempt $RETRY/$MAX_RETRIES)..."
  sleep 2
done

if [ "${AUTO_SEED:-true}" = "true" ]; then
  USER_COUNT=$(node -e "
    import('@prisma/client').then(async ({ PrismaClient }) => {
      const p = new PrismaClient();
      try {
        const count = await p.user.count();
        console.log(count);
      } finally {
        await p.\$disconnect();
      }
    }).catch(() => console.log('0'));
  ")
  if [ "$USER_COUNT" = "0" ]; then
    echo "[CampusPass] Database is empty — running initial demo seed..."
    npm run seed
  else
    echo "[CampusPass] Database already has $USER_COUNT user(s) — skipping auto-seed."
  fi
fi

echo "[CampusPass] Starting API server on port ${PORT:-5000}..."
exec npm start
