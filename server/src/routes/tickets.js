import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../lib/errors.js';
import { parseAndVerifyQrToken } from '../lib/qr.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/my', authenticate, requireRole('STUDENT'), async (req, res, next) => {
  try {
    const tickets = await prisma.registration.findMany({
      where: { userId: req.user.id },
      orderBy: { event: { eventDate: 'asc' } },
      include: {
        event: {
          select: {
            id: true,
            title: true,
            description: true,
            venue: true,
            eventDate: true,
            clubName: true,
            capacity: true,
            registeredCount: true,
          },
        },
      },
    });

    return res.json({
      tickets: tickets.map((t) => ({
        id: t.id,
        eventId: t.eventId,
        userId: t.userId,
        qrToken: t.qrToken,
        checkedIn: t.checkedIn,
        checkedInAt: t.checkedInAt,
        createdAt: t.createdAt,
        event: t.event,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/verify', authenticate, requireRole('ORGANIZER'), async (req, res, next) => {
  try {
    const { token, qrData, eventId: selectedEventId } = req.body || {};

    if (!selectedEventId || typeof selectedEventId !== 'string') {
      throw new ApiError(400, 'Please select an event before scanning tickets');
    }

    const event = await prisma.event.findUnique({
      where: { id: selectedEventId },
      select: { id: true, title: true, organizerId: true },
    });

    if (!event) {
      throw new ApiError(404, 'Selected event not found');
    }
    if (event.organizerId !== req.user.id) {
      throw new ApiError(403, 'You can only scan tickets for events you organize');
    }

    const rawToken =
      token !== undefined
        ? token
        : qrData !== undefined
          ? qrData
          : req.body?.registrationId
            ? req.body
            : '';

    const verification = parseAndVerifyQrToken(rawToken);
    if (!verification.valid) {
      return res.status(400).json({
        status: 'INVALID',
        color: 'red',
        valid: false,
        message: verification.message,
      });
    }

    const { registrationId, eventId, userId } = verification.payload;

    if (eventId !== selectedEventId) {
      return res.status(400).json({
        status: 'WRONG_EVENT',
        color: 'red',
        valid: false,
        message: `Ticket belongs to a different event (expected "${event.title}")`,
      });
    }

    const scanResult = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw`
        SELECT
          r.id,
          r.event_id,
          r.user_id,
          r.checked_in,
          r.checked_in_at,
          u.name AS student_name,
          u.email AS student_email,
          u.roll_number AS student_roll_number
        FROM registrations r
        JOIN users u ON u.id = r.user_id
        WHERE r.id = ${registrationId}
        FOR UPDATE OF r
      `;

      if (!rows || rows.length === 0) {
        return {
          httpStatus: 404,
          body: {
            status: 'INVALID',
            color: 'red',
            valid: false,
            message: 'Ticket record not found (may have been cancelled)',
          },
        };
      }

      const reg = rows[0];

      if (reg.event_id !== eventId || reg.user_id !== userId) {
        return {
          httpStatus: 400,
          body: {
            status: 'INVALID',
            color: 'red',
            valid: false,
            message: 'Ticket identity mismatch',
          },
        };
      }

      const student = {
        name: reg.student_name,
        email: reg.student_email,
        rollNumber: reg.student_roll_number,
      };

      if (reg.checked_in) {
        return {
          httpStatus: 200,
          body: {
            status: 'ALREADY_CHECKED_IN',
            color: 'yellow',
            valid: false,
            message: 'Already checked in',
            student,
            checkedInAt: reg.checked_in_at,
            event: { id: event.id, title: event.title },
          },
        };
      }

      const updatedRows = await tx.$queryRaw`
        UPDATE registrations
        SET checked_in = true, checked_in_at = NOW()
        WHERE id = ${reg.id}
        RETURNING checked_in_at
      `;

      return {
        httpStatus: 200,
        body: {
          status: 'VALID',
          color: 'green',
          valid: true,
          message: 'Valid entry — Gate check-in approved!',
          student,
          checkedInAt: updatedRows[0]?.checked_in_at || new Date().toISOString(),
          event: { id: event.id, title: event.title },
        },
      };
    });

    return res.status(scanResult.httpStatus).json(scanResult.body);
  } catch (err) {
    return next(err);
  }
});

export default router;
