import crypto from 'node:crypto';
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../lib/errors.js';
import { createSignedQrToken } from '../lib/qr.js';
import { sendTicketConfirmationEmail } from '../lib/mailer.js';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';

const router = Router();

function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function validateEventPayload(body, { partial = false } = {}) {
  const { title, description, venue, eventDate, clubName, capacity } = body || {};

  if (!partial || title !== undefined) {
    if (!title || typeof title !== 'string' || title.trim().length < 3) {
      throw new ApiError(400, 'Event title must be at least 3 characters');
    }
  }
  if (!partial || description !== undefined) {
    if (!description || typeof description !== 'string' || description.trim().length < 10) {
      throw new ApiError(400, 'Event description must be at least 10 characters');
    }
  }
  if (!partial || venue !== undefined) {
    if (!venue || typeof venue !== 'string' || venue.trim().length < 2) {
      throw new ApiError(400, 'Venue is required');
    }
  }
  if (!partial || clubName !== undefined) {
    if (!clubName || typeof clubName !== 'string' || clubName.trim().length < 2) {
      throw new ApiError(400, 'Club name is required');
    }
  }

  let parsedDate;
  if (!partial || eventDate !== undefined) {
    parsedDate = new Date(eventDate);
    if (!eventDate || Number.isNaN(parsedDate.getTime())) {
      throw new ApiError(400, 'Valid event date and time are required');
    }
  }

  let parsedCapacity;
  if (!partial || capacity !== undefined) {
    parsedCapacity = Number(capacity);
    if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 10000) {
      throw new ApiError(400, 'Seat capacity must be a whole number between 1 and 10,000');
    }
  }

  return {
    ...(title !== undefined ? { title: title.trim() } : {}),
    ...(description !== undefined ? { description: description.trim() } : {}),
    ...(venue !== undefined ? { venue: venue.trim() } : {}),
    ...(clubName !== undefined ? { clubName: clubName.trim() } : {}),
    ...(parsedDate !== undefined ? { eventDate: parsedDate } : {}),
    ...(parsedCapacity !== undefined ? { capacity: parsedCapacity } : {}),
  };
}

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const club = typeof req.query.club === 'string' ? req.query.club.trim() : '';
    const mine = req.query.mine === 'true';

    const where = {};

    if (mine && req.user?.role === 'ORGANIZER') {
      where.organizerId = req.user.id;
    }

    if (club && club !== 'ALL') {
      where.clubName = club;
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { venue: { contains: search, mode: 'insensitive' } },
        { clubName: { contains: search, mode: 'insensitive' } },
      ];
    }

    const events = await prisma.event.findMany({
      where,
      orderBy: { eventDate: 'asc' },
      include: {
        organizer: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    const eventIds = events.map((e) => e.id);

    const [checkedInGroups, userRegistrations] = await Promise.all([
      eventIds.length > 0
        ? prisma.registration.groupBy({
            by: ['eventId'],
            where: { eventId: { in: eventIds }, checkedIn: true },
            _count: { _all: true },
          })
        : [],
      req.user && eventIds.length > 0
        ? prisma.registration.findMany({
            where: { userId: req.user.id, eventId: { in: eventIds } },
            select: { id: true, eventId: true, checkedIn: true },
          })
        : [],
    ]);

    const checkedInMap = new Map(checkedInGroups.map((g) => [g.eventId, g._count._all]));
    const regMap = new Map(userRegistrations.map((r) => [r.eventId, r]));

    const formatted = events.map((event) => {
      const userReg = regMap.get(event.id);
      return {
        ...event,
        remainingSeats: Math.max(0, event.capacity - event.registeredCount),
        checkedInCount: checkedInMap.get(event.id) || 0,
        isRegistered: Boolean(userReg),
        registrationId: userReg?.id || null,
      };
    });

    return res.json({ events: formatted });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const event = await prisma.event.findUnique({
      where: { id: req.params.id },
      include: {
        organizer: { select: { id: true, name: true, email: true } },
      },
    });

    if (!event) {
      throw new ApiError(404, 'Event not found');
    }

    const [checkedInCount, userReg] = await Promise.all([
      prisma.registration.count({ where: { eventId: event.id, checkedIn: true } }),
      req.user
        ? prisma.registration.findUnique({
            where: { eventId_userId: { eventId: event.id, userId: req.user.id } },
            select: { id: true, checkedIn: true },
          })
        : null,
    ]);

    return res.json({
      event: {
        ...event,
        remainingSeats: Math.max(0, event.capacity - event.registeredCount),
        checkedInCount,
        isRegistered: Boolean(userReg),
        registrationId: userReg?.id || null,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, requireRole('ORGANIZER'), async (req, res, next) => {
  try {
    const data = validateEventPayload(req.body);
    const event = await prisma.event.create({
      data: {
        ...data,
        organizerId: req.user.id,
      },
      include: {
        organizer: { select: { id: true, name: true, email: true } },
      },
    });

    return res.status(201).json({
      event: {
        ...event,
        remainingSeats: event.capacity,
        checkedInCount: 0,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', authenticate, requireRole('ORGANIZER'), async (req, res, next) => {
  try {
    const existing = await prisma.event.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      throw new ApiError(404, 'Event not found');
    }
    if (existing.organizerId !== req.user.id) {
      throw new ApiError(403, 'You can only edit events that you created');
    }

    const updates = validateEventPayload(req.body, { partial: true });

    if (updates.capacity !== undefined && updates.capacity < existing.registeredCount) {
      throw new ApiError(
        400,
        `Capacity cannot be reduced below current registered count (${existing.registeredCount})`
      );
    }

    const updated = await prisma.event.update({
      where: { id: existing.id },
      data: updates,
      include: {
        organizer: { select: { id: true, name: true, email: true } },
      },
    });

    const checkedInCount = await prisma.registration.count({
      where: { eventId: updated.id, checkedIn: true },
    });

    return res.json({
      event: {
        ...updated,
        remainingSeats: Math.max(0, updated.capacity - updated.registeredCount),
        checkedInCount,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', authenticate, requireRole('ORGANIZER'), async (req, res, next) => {
  try {
    const existing = await prisma.event.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      throw new ApiError(404, 'Event not found');
    }
    if (existing.organizerId !== req.user.id) {
      throw new ApiError(403, 'You can only delete events that you created');
    }

    await prisma.event.delete({ where: { id: existing.id } });
    return res.json({ message: 'Event deleted successfully' });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/attendees', authenticate, requireRole('ORGANIZER'), async (req, res, next) => {
  try {
    const event = await prisma.event.findUnique({
      where: { id: req.params.id },
    });

    if (!event) {
      throw new ApiError(404, 'Event not found');
    }
    if (event.organizerId !== req.user.id) {
      throw new ApiError(403, 'You can only view attendees for events you created');
    }

    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'all';

    const allRegistrations = await prisma.registration.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            rollNumber: true,
          },
        },
      },
    });

    const checkedInCount = allRegistrations.filter((r) => r.checkedIn).length;

    const filtered = allRegistrations.filter((reg) => {
      if (statusFilter === 'checked_in' && !reg.checkedIn) return false;
      if (statusFilter === 'pending' && reg.checkedIn) return false;

      if (!search) return true;
      return (
        reg.user.name.toLowerCase().includes(search) ||
        reg.user.email.toLowerCase().includes(search) ||
        (reg.user.rollNumber || '').toLowerCase().includes(search)
      );
    });

    return res.json({
      event,
      stats: {
        capacity: event.capacity,
        registeredCount: event.registeredCount,
        remainingSeats: Math.max(0, event.capacity - event.registeredCount),
        checkedInCount,
        pendingCount: Math.max(0, allRegistrations.length - checkedInCount),
      },
      attendees: filtered.map((reg) => ({
        registrationId: reg.id,
        studentId: reg.user.id,
        name: reg.user.name,
        email: reg.user.email,
        rollNumber: reg.user.rollNumber,
        checkedIn: reg.checkedIn,
        checkedInAt: reg.checkedInAt,
        registeredAt: reg.createdAt,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/export', authenticate, requireRole('ORGANIZER'), async (req, res, next) => {
  try {
    const event = await prisma.event.findUnique({ where: { id: req.params.id } });
    if (!event) {
      throw new ApiError(404, 'Event not found');
    }
    if (event.organizerId !== req.user.id) {
      throw new ApiError(403, 'You can only export attendees for events you created');
    }

    const registrations = await prisma.registration.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: 'asc' },
      include: {
        user: { select: { name: true, email: true, rollNumber: true } },
      },
    });

    const headers = [
      'Registration ID',
      'Student Name',
      'Roll Number',
      'Email',
      'Checked In',
      'Checked In At',
      'Registered At',
    ];

    const rows = registrations.map((reg) =>
      [
        reg.id,
        reg.user.name,
        reg.user.rollNumber || 'N/A',
        reg.user.email,
        reg.checkedIn ? 'Yes' : 'No',
        reg.checkedInAt ? reg.checkedInAt.toISOString() : '',
        reg.createdAt.toISOString(),
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
    const slug = event.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${slug || 'event'}-attendees.csv"`);
    return res.send(csv);
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/register', authenticate, requireRole('STUDENT'), async (req, res, next) => {
  try {
    const eventId = req.params.id;
    const userId = req.user.id;

    const result = await prisma.$transaction(async (tx) => {
      // Acquire row-level exclusive lock on the event row to serialize concurrent capacity checks
      const lockedEvents = await tx.$queryRaw`
        SELECT id, title, venue, event_date, club_name, capacity, registered_count
        FROM events
        WHERE id = ${eventId}
        FOR UPDATE
      `;

      if (!lockedEvents || lockedEvents.length === 0) {
        throw new ApiError(404, 'Event not found');
      }

      const lockedEvent = lockedEvents[0];

      const existingReg = await tx.registration.findUnique({
        where: {
          eventId_userId: { eventId, userId },
        },
      });

      if (existingReg) {
        throw new ApiError(409, 'You are already registered for this event');
      }

      if (Number(lockedEvent.registered_count) >= Number(lockedEvent.capacity)) {
        throw new ApiError(409, 'Sorry, this event is already at full capacity');
      }

      const registrationId = crypto.randomUUID();
      const { tokenString, payload } = createSignedQrToken({
        registrationId,
        eventId,
        userId,
      });

      const registration = await tx.registration.create({
        data: {
          id: registrationId,
          eventId,
          userId,
          qrToken: tokenString,
        },
      });

      await tx.$executeRaw`
        UPDATE events
        SET registered_count = registered_count + 1, updated_at = NOW()
        WHERE id = ${eventId}
      `;

      return {
        registration: {
          ...registration,
          qrPayload: payload,
        },
        event: {
          id: lockedEvent.id,
          title: lockedEvent.title,
          venue: lockedEvent.venue,
          eventDate: lockedEvent.event_date,
          clubName: lockedEvent.club_name,
          capacity: Number(lockedEvent.capacity),
          registeredCount: Number(lockedEvent.registered_count) + 1,
        },
      };
    });

    // Fire-and-forget confirmation email so email delivery issues never break registration
    void sendTicketConfirmationEmail({
      student: req.user,
      event: result.event,
      registration: result.registration,
    });

    return res.status(201).json({
      message: 'Registration confirmed! Your digital QR pass is ready.',
      registration: result.registration,
      event: result.event,
    });
  } catch (err) {
    if (err?.code === 'P2002') {
      return next(new ApiError(409, 'You are already registered for this event'));
    }
    return next(err);
  }
});

router.delete('/:id/register', authenticate, requireRole('STUDENT'), async (req, res, next) => {
  try {
    const eventId = req.params.id;
    const userId = req.user.id;

    await prisma.$transaction(async (tx) => {
      const lockedEvents = await tx.$queryRaw`
        SELECT id
        FROM events
        WHERE id = ${eventId}
        FOR UPDATE
      `;

      if (!lockedEvents || lockedEvents.length === 0) {
        throw new ApiError(404, 'Event not found');
      }

      const registration = await tx.registration.findUnique({
        where: { eventId_userId: { eventId, userId } },
      });

      if (!registration) {
        throw new ApiError(404, 'Registration not found');
      }

      if (registration.checkedIn) {
        throw new ApiError(400, 'Cannot cancel a ticket that has already been checked in');
      }

      await tx.registration.delete({ where: { id: registration.id } });

      await tx.$executeRaw`
        UPDATE events
        SET registered_count = GREATEST(registered_count - 1, 0), updated_at = NOW()
        WHERE id = ${eventId}
      `;
    });

    return res.json({ message: 'Registration cancelled successfully' });
  } catch (err) {
    return next(err);
  }
});

export default router;
