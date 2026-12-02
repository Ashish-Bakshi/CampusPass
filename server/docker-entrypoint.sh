#!/bin/sh
set -e

echo "Applying Prisma database migrations..."
npx prisma migrate deploy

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
    echo "Database is empty — running initial demo seed..."
    npm run seed
  else
    echo "Database already has $USER_COUNT user(s) — skipping auto-seed."
  fi
fi

echo "Starting CampusPass API server..."
exec npm start
