import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { ApiError } from './lib/errors.js';
import authRoutes from './routes/auth.js';
import eventRoutes from './routes/events.js';
import ticketRoutes from './routes/tickets.js';

export function createApp() {
  const app = express();

  const allowedOrigins = env.clientUrl
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const allowLanCors = process.env.ALLOW_LAN_CORS === 'true';

  function isLocalOrLanOrigin(origin) {
    try {
      const url = new URL(origin);
      const host = url.hostname;
      if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
        return true;
      }
      if (!allowLanCors) return false;
      return (
        /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
        /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
        /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(host)
      );
    } catch {
      return false;
    }
  }

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin) || isLocalOrLanOrigin(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'campuspass-api', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/tickets', ticketRoutes);

  app.use((_req, _res, next) => {
    next(new ApiError(404, 'API endpoint not found'));
  });

  app.use((err, _req, res, _next) => {
    const statusCode = err instanceof ApiError ? err.statusCode : 500;
    const message =
      err instanceof ApiError
        ? err.message
        : env.isProduction
          ? 'Internal server error'
          : err.message || 'Internal server error';

    if (statusCode >= 500) {
      console.error('[Server Error]', err);
    }

    res.status(statusCode).json({
      error: message,
      ...(err instanceof ApiError && err.details ? { details: err.details } : {}),
    });
  });

  return app;
}
