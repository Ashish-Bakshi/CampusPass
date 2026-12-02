import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../lib/errors.js';
import { computeQrSignature, parseAndVerifyQrToken } from '../lib/qr.js';
import { broadcastRealtimeEvent } from '../lib/realtime.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

async function recordScanLog({
  eventId,
  registrationId = null,
  scannedById,
  status,
  reason = null,
  studentName = null,
  studentRoll = null,
}) {
  try {
    const log = await prisma.scanLog.create({
      data: {
        eventId,
        registrationId,
        scannedById,
        status,
        reason,
        studentName,
        studentRoll,
      },
    });
    broadcastRealtimeEvent('scan:logged', {
      eventId,
      log: {
        id: log.id,
        eventId: log.eventId,
        status: log.status,
        reason: log.reason,
        studentName: log.studentName,
        studentRoll: log.studentRoll,
        createdAt: log.createdAt,
      },
    });
    return log;
  } catch (err) {
    console.warn('[ScanLog] Failed to record scan log:', err.message);
    return null;
  }
}

router.get('/my', authenticate, requireRole('STUDENT'), async (req, res, next) => {
  try {
    const [tickets, waitlistRows] = await Promise.all([
      prisma.registration.findMany({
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
              durationMinutes: true,
              category: true,
              clubName: true,
              capacity: true,
              registeredCount: true,
            },
          },
        },
      }),
      prisma.waitlistEntry.findMany({
        where: { userId: req.user.id },
        orderBy: { event: { eventDate: 'asc' } },
        include: {
          event: {
            select: {
              id: true,
              title: true,
              venue: true,
              eventDate: true,
              durationMinutes: true,
              category: true,
              clubName: true,
              capacity: true,
              registeredCount: true,
            },
          },
        },
      }),
    ]);

    const waitlistWithPos = await Promise.all(
      waitlistRows.map(async (w) => {
        const ahead = await prisma.waitlistEntry.count({
          where: { eventId: w.eventId, createdAt: { lt: w.createdAt } },
        });
        return {
          id: w.id,
          eventId: w.eventId,
          position: ahead + 1,
          joinedAt: w.createdAt,
          event: w.event,
        };
      })
    );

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
      waitlist: waitlistWithPos,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/logs/:eventId', authenticate, requireRole('ORGANIZER'), async (req, res, next) => {
  try {
    const event = await prisma.event.findUnique({
      where: { id: req.params.eventId },
      select: { id: true, organizerId: true },
    });

    if (!event) {
      throw new ApiError(404, 'Event not found');
    }
    if (event.organizerId !== req.user.id) {
      throw new ApiError(403, 'You can only view scan logs for events you organize');
    }

    const logs = await prisma.scanLog.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    return res.json({ logs });
  } catch (err) {
    return next(err);
  }
});

// Public HMAC-verified pass lookup for shared mobile pass links (no login required, read-only)
router.post('/pass', async (req, res, next) => {
  try {
    const rawToken = req.body?.token ?? '';
    const verification = parseAndVerifyQrToken(rawToken);
    if (!verification.valid) {
      throw new ApiError(400, verification.message || 'Invalid or tampered pass link');
    }

    const { registrationId, eventId, userId } = verification.payload;
    const reg = await prisma.registration.findUnique({
      where: { id: registrationId },
      include: {
        user: {
          select: { id: true, name: true, rollNumber: true },
        },
        event: {
          select: {
            id: true,
            title: true,
            description: true,
            venue: true,
            eventDate: true,
            durationMinutes: true,
            category: true,
            clubName: true,
          },
        },
      },
    });

    if (!reg || reg.eventId !== eventId || reg.userId !== userId) {
      throw new ApiError(404, 'Pass not found or has been cancelled');
    }

    return res.json({
      ticket: {
        id: reg.id,
        eventId: reg.eventId,
        userId: reg.userId,
        qrToken: reg.qrToken,
        checkedIn: reg.checkedIn,
        checkedInAt: reg.checkedInAt,
        createdAt: reg.createdAt,
        event: reg.event,
      },
      holder: {
        name: reg.user.name,
        rollNumber: reg.user.rollNumber,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// Read-only HMAC-SHA256 inspector for Security Lab demonstrations (does NOT check in)
router.post('/inspect', authenticate, requireRole('ORGANIZER'), async (req, res, next) => {
  try {
    const rawToken = req.body?.token ?? '';
    const verification = parseAndVerifyQrToken(rawToken);

    let expectedSignaturePreview = null;
    if (typeof rawToken === 'string') {
      try {
        const parsed = JSON.parse(rawToken.trim());
        if (parsed?.registrationId && parsed?.eventId && parsed?.userId) {
          expectedSignaturePreview = computeQrSignature({
            registrationId: parsed.registrationId,
            eventId: parsed.eventId,
            userId: parsed.userId,
          });
        }
      } catch {
        // Ignore parse error for preview
      }
    }

    return res.json({
      valid: verification.valid,
      reason: verification.reason || 'HMAC_VERIFIED',
      message: verification.valid
        ? 'HMAC-SHA256 signature matched in constant time (crypto.timingSafeEqual)'
        : verification.message,
      payload: verification.payload || null,
      expectedSignaturePreview,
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
      select: { id: true, title: true, organizerId: true, capacity: true, registeredCount: true },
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
      await recordScanLog({
        eventId: event.id,
        scannedById: req.user.id,
        status: 'INVALID',
        reason: verification.reason || verification.message,
      });

      return res.status(400).json({
        status: 'INVALID',
        color: 'red',
        valid: false,
        message: verification.message,
      });
    }

    const { registrationId, eventId, userId } = verification.payload;

    if (eventId !== selectedEventId) {
      await recordScanLog({
        eventId: event.id,
        registrationId,
        scannedById: req.user.id,
        status: 'WRONG_EVENT',
        reason: 'Ticket belongs to another event',
      });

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
          logStatus: 'INVALID',
          logReason: 'Ticket record not found (may have been cancelled)',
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
          logStatus: 'INVALID',
          logReason: 'Ticket identity mismatch',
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
          logStatus: 'ALREADY_CHECKED_IN',
          logReason: 'Duplicate gate scan attempt',
          student,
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

      const checkedInCount = await tx.registration.count({
        where: { eventId: event.id, checkedIn: true },
      });

      return {
        httpStatus: 200,
        logStatus: 'VALID',
        logReason: 'Gate check-in approved',
        student,
        checkedInCount,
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

    await recordScanLog({
      eventId: event.id,
      registrationId,
      scannedById: req.user.id,
      status: scanResult.logStatus,
      reason: scanResult.logReason,
      studentName: scanResult.student?.name || null,
      studentRoll: scanResult.student?.rollNumber || null,
    });

    if (scanResult.logStatus === 'VALID') {
      broadcastRealtimeEvent('ticket:checked_in', {
        eventId: event.id,
        eventTitle: event.title,
        studentName: scanResult.student?.name,
        studentRoll: scanResult.student?.rollNumber,
        checkedInCount: scanResult.checkedInCount,
      });

      broadcastRealtimeEvent('event:updated', {
        eventId: event.id,
        registeredCount: event.registeredCount,
        capacity: event.capacity,
        checkedInCount: scanResult.checkedInCount,
      });
    }

    return res.status(scanResult.httpStatus).json(scanResult.body);
  } catch (err) {
    return next(err);
  }
});

export default router;
