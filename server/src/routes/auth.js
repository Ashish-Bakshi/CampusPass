import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../lib/errors.js';
import {
  authenticate,
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
} from '../middleware/auth.js';

const router = Router();

const ALLOWED_ROLES = new Set(['STUDENT', 'ORGANIZER']);

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, role = 'STUDENT', rollNumber } = req.body || {};

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      throw new ApiError(400, 'Full name is required (at least 2 characters)');
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      throw new ApiError(400, 'A valid email address is required');
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      throw new ApiError(400, 'Password must be at least 6 characters long');
    }

    const normalizedRole = String(role).toUpperCase();
    if (!ALLOWED_ROLES.has(normalizedRole)) {
      throw new ApiError(400, 'Role must be STUDENT or ORGANIZER');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanedRoll = typeof rollNumber === 'string' ? rollNumber.trim().toUpperCase() : null;

    if (normalizedRole === 'STUDENT' && (!cleanedRoll || cleanedRoll.length < 3)) {
      throw new ApiError(400, 'Roll number is required for student accounts');
    }

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      throw new ApiError(409, 'An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: normalizedRole,
        rollNumber: normalizedRole === 'STUDENT' ? cleanedRoll : null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        rollNumber: true,
        createdAt: true,
      },
    });

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      user,
      token,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      throw new ApiError(400, 'Email and password are required');
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const userRecord = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (!userRecord) {
      throw new ApiError(401, 'Invalid email or password');
    }

    const isMatch = await bcrypt.compare(String(password), userRecord.passwordHash);
    if (!isMatch) {
      throw new ApiError(401, 'Invalid email or password');
    }

    const user = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      role: userRecord.role,
      rollNumber: userRecord.rollNumber,
      createdAt: userRecord.createdAt,
    };

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.json({
      user,
      token,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  return res.json({ message: 'Logged out successfully' });
});

router.get('/me', authenticate, (req, res) => {
  return res.json({ user: req.user });
});

export default router;
