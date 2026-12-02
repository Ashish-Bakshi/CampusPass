import dotenv from 'dotenv';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && (!process.env.JWT_SECRET || !process.env.QR_HMAC_SECRET)) {
  throw new Error('JWT_SECRET and QR_HMAC_SECRET must be set in production');
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  port: Number(process.env.PORT || 5000),
  databaseUrl: process.env.DATABASE_URL,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'dev-campuspass-jwt-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  qrHmacSecret: process.env.QR_HMAC_SECRET || 'dev-campuspass-hmac-qr-secret',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'CampusPass <noreply@campuspass.edu>',
};
