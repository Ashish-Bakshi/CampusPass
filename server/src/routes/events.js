import crypto from 'node:crypto';
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../lib/errors.js';
import { createSignedQrToken } from '../lib/qr.js';
import { sendTicketConfirmationEmail } from '../lib/mailer.js';
import { registerSseClient, broadcastRealtimeEvent } from '../lib/realtime.js';
import { findScheduleConflicts } from '../lib/schedule.js';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';

const router = Router();

const ALLOWED_CATEGORIES = ['General', 'Hackathon', 'Workshop', 'Cultural', 'Talk', 'Sports'];

function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function validateEventPayload(body, { partial = false } = {}) {
  const { title, description, venue, eventDate, clubName, capacity, durationMinutes, category } =
    body || {};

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

  let parsedDuration;
  if (durationMinutes !== undefined) {
    parsedDuration = Number(durationMinutes);
    if (!Number.isInteger(parsedDuration) || parsedDuration < 15 || parsedDuration > 2880) {
      throw new ApiError(400, 'Duration must be a whole number between 15 and 2,880 minutes');
    }
  } else if (!partial) {
    parsedDuration = 120;
  }

  let normalizedCategory;
  if (category !== undefined) {
    const trimmed = String(category).trim();
    normalizedCategory = ALLOWED_CATEGORIES.includes(trimmed) ? trimmed : 'General';
  } else if (!partial) {
    normalizedCategory = 'General';
  }

  return {
    ...(title !== undefined ? { title: title.trim() } : {}),
    ...(description !== undefined ? { description: description.trim() } : {}),
    ...(venue !== undefined ? { venue: venue.trim() } : {}),
    ...(clubName !== undefined ? { clubName: clubName.trim() } : {}),
    ...(parsedDate !== undefined ? { eventDate: parsedDate } : {}),
    ...(parsedCapacity !== undefined ? { capacity: parsedCapacity } : {}),
    ...(parsedDuration !== undefined ? { durationMinutes: parsedDuration } : {}),
    ...(normalizedCategory !== undefined ? { category: normalizedCategory } : {}),
  };
}

// Real-time Server-Sent Events stream for live seat counts, gate scans, and waitlist promotions
router.get('/stream', optionalAuth, (req, res) => {
  registerSseClient(req, res);
});

// Organizer aggregate analytics overview across all owned events
router.get(
  '/analytics/overview',
  authenticate,
  requireRole('ORGANIZER'),
  async (req, res, next) => {
    try {
      const organizerEvents = await prisma.event.findMany({
        where: { organizerId: req.user.id },
        orderBy: { eventDate: 'asc' },
        select: {
          id: true,
          title: true,
          clubName: true,
          category: true,
          capacity: true,
          registeredCount: true,
          eventDate: true,
        },
      });

      const eventIds = organizerEvents.map((e) => e.id);

      const [checkedInGroups, waitlistGroups, scanStatusGroups, recentScans] =
        eventIds.length > 0
          ? await Promise.all([
              prisma.registration.groupBy({
                by: ['eventId'],
                where: { eventId: { in: eventIds }, checkedIn: true },
                _count: { _all: true },
              }),
              prisma.waitlistEntry.groupBy({
                by: ['eventId'],
                where: { eventId: { in: eventIds } },
                _count: { _all: true },
              }),
              prisma.scanLog.groupBy({
                by: ['status'],
                where: { eventId: { in: eventIds } },
                _count: { _all: true },
              }),
              prisma.scanLog.findMany({
                where: { eventId: { in: eventIds } },
                orderBy: { createdAt: 'desc' },
                take: 15,
                include: {
                  event: { select: { id: true, title: true } },
                },
              }),
            ])
          : [[], [], [], []];

      const checkedInMap = new Map(checkedInGroups.map((g) => [g.eventId, g._count._all]));
      const waitlistMap = new Map(waitlistGroups.map((g) => [g.eventId, g._count._all]));

      const scanBreakdown = {
        VALID: 0,
        ALREADY_CHECKED_IN: 0,
        WRONG_EVENT: 0,
        INVALID: 0,
      };
      for (const row of scanStatusGroups) {
        scanBreakdown[row.status] = row._count._all;
      }

      const perEvent = organizerEvents.map((evt) => ({
        id: evt.id,
        title: evt.title,
        clubName: evt.clubName,
        category: evt.category,
        capacity: evt.capacity,
        registeredCount: evt.registeredCount,
        checkedInCount: checkedInMap.get(evt.id) || 0,
        waitlistCount: waitlistMap.get(evt.id) || 0,
        eventDate: evt.eventDate,
      }));

      return res.json({
        perEvent,
        scanBreakdown,
        recentScans: recentScans.map((s) => ({
          id: s.id,
          eventId: s.eventId,
          eventTitle: s.event?.title || '',
          status: s.status,
          reason: s.reason,
          studentName: s.studentName,
          studentRoll: s.studentRoll,
          createdAt: s.createdAt,
        })),
      });
    } catch (err) {
      return next(err);
    }
  }
);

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
        { category: { contains: search, mode: 'insensitive' } },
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

    const [
      checkedInGroups,
      waitlistGroups,
      userRegistrations,
      userAllRegisteredEvents,
      userWaitlistEntries,
    ] = await Promise.all([
      eventIds.length > 0
        ? prisma.registration.groupBy({
            by: ['eventId'],
            where: { eventId: { in: eventIds }, checkedIn: true },
            _count: { _all: true },
          })
        : [],
      eventIds.length > 0
        ? prisma.waitlistEntry.groupBy({
            by: ['eventId'],
            where: { eventId: { in: eventIds } },
            _count: { _all: true },
          })
        : [],
      req.user && eventIds.length > 0
        ? prisma.registration.findMany({
            where: { userId: req.user.id, eventId: { in: eventIds } },
            select: { id: true, eventId: true, checkedIn: true },
          })
        : [],
      req.user
        ? prisma.registration.findMany({
            where: { userId: req.user.id },
            include: {
              event: {
                select: {
                  id: true,
                  title: true,
                  eventDate: true,
                  durationMinutes: true,
                  venue: true,
                },
              },
            },
          })
        : [],
      req.user && eventIds.length > 0
        ? prisma.waitlistEntry.findMany({
            where: { userId: req.user.id, eventId: { in: eventIds } },
            select: { id: true, eventId: true, createdAt: true },
          })
        : [],
    ]);

    // Compute exact 1-based waitlist positions for the current user's waitlisted events
    const waitlistPosMap = new Map();
    if (userWaitlistEntries.length > 0) {
      const posEntries = await Promise.all(
        userWaitlistEntries.map(async (entry) => {
          const aheadCount = await prisma.waitlistEntry.count({
            where: {
              eventId: entry.eventId,
              createdAt: { lt: entry.createdAt },
            },
          });
          return [entry.eventId, aheadCount + 1];
        })
      );
      for (const [evtId, pos] of posEntries) {
        waitlistPosMap.set(evtId, pos);
      }
    }

    const checkedInMap = new Map(checkedInGroups.map((g) => [g.eventId, g._count._all]));
    const waitlistCountMap = new Map(waitlistGroups.map((g) => [g.eventId, g._count._all]));
    const regMap = new Map(userRegistrations.map((r) => [r.eventId, r]));
    const registeredEventList = userAllRegisteredEvents.map((r) => r.event).filter(Boolean);

    const formatted = events.map((event) => {
      const userReg = regMap.get(event.id);
      const waitlistPosition = waitlistPosMap.get(event.id) || null;
      const conflicts =
        req.user && !userReg ? findScheduleConflicts(event, registeredEventList) : [];

      return {
        ...event,
        remainingSeats: Math.max(0, event.capacity - event.registeredCount),
        checkedInCount: checkedInMap.get(event.id) || 0,
        waitlistCount: waitlistCountMap.get(event.id) || 0,
        isRegistered: Boolean(userReg),
        registrationId: userReg?.id || null,
        isWaitlisted: Boolean(waitlistPosition),
        waitlistPosition,
        conflicts,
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

    const [checkedInCount, waitlistCount, userReg, userWaitlist, userRegs] = await Promise.all([
      prisma.registration.count({ where: { eventId: event.id, checkedIn: true } }),
      prisma.waitlistEntry.count({ where: { eventId: event.id } }),
      req.user
        ? prisma.registration.findUnique({
            where: { eventId_userId: { eventId: event.id, userId: req.user.id } },
            select: { id: true, checkedIn: true },
          })
        : null,
      req.user
        ? prisma.waitlistEntry.findUnique({
            where: { eventId_userId: { eventId: event.id, userId: req.user.id } },
          })
        : null,
      req.user
        ? prisma.registration.findMany({
            where: { userId: req.user.id },
            include: {
              event: {
                select: {
                  id: true,
                  title: true,
                  eventDate: true,
                  durationMinutes: true,
                  venue: true,
                },
              },
            },
          })
        : [],
    ]);

    let waitlistPosition = null;
    if (userWaitlist) {
      const ahead = await prisma.waitlistEntry.count({
        where: { eventId: event.id, createdAt: { lt: userWaitlist.createdAt } },
      });
      waitlistPosition = ahead + 1;
    }

    const conflicts =
      req.user && !userReg
        ? findScheduleConflicts(
            event,
            userRegs.map((r) => r.event).filter(Boolean)
          )
        : [];

    return res.json({
      event: {
        ...event,
        remainingSeats: Math.max(0, event.capacity - event.registeredCount),
        checkedInCount,
        waitlistCount,
        isRegistered: Boolean(userReg),
        registrationId: userReg?.id || null,
        isWaitlisted: Boolean(waitlistPosition),
        waitlistPosition,
        conflicts,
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

    broadcastRealtimeEvent('event:created', { eventId: event.id, title: event.title });

    return res.status(201).json({
      event: {
        ...event,
        remainingSeats: event.capacity,
        checkedInCount: 0,
        waitlistCount: 0,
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

    const [checkedInCount, waitlistCount] = await Promise.all([
      prisma.registration.count({ where: { eventId: updated.id, checkedIn: true } }),
      prisma.waitlistEntry.count({ where: { eventId: updated.id } }),
    ]);

    broadcastRealtimeEvent('event:updated', {
      eventId: updated.id,
      registeredCount: updated.registeredCount,
      capacity: updated.capacity,
      checkedInCount,
      waitlistCount,
    });

    return res.json({
      event: {
        ...updated,
        remainingSeats: Math.max(0, updated.capacity - updated.registeredCount),
        checkedInCount,
        waitlistCount,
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
    broadcastRealtimeEvent('event:deleted', { eventId: existing.id });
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

    const [allRegistrations, waitlistEntries, scanLogs] = await Promise.all([
      prisma.registration.findMany({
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
      }),
      prisma.waitlistEntry.findMany({
        where: { eventId: event.id },
        orderBy: { createdAt: 'asc' },
        include: {
          user: {
            select: { id: true, name: true, email: true, rollNumber: true },
          },
        },
      }),
      prisma.scanLog.findMany({
        where: { eventId: event.id },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
    ]);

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
        waitlistCount: waitlistEntries.length,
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
      waitlist: waitlistEntries.map((w, idx) => ({
        id: w.id,
        position: idx + 1,
        studentId: w.user.id,
        name: w.user.name,
        email: w.user.email,
        rollNumber: w.user.rollNumber,
        joinedAt: w.createdAt,
      })),
      scanLogs,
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
    const force = Boolean(req.body?.force);

    const result = await prisma.$transaction(async (tx) => {
      // Acquire row-level exclusive lock on the event row to serialize concurrent capacity checks
      const lockedEvents = await tx.$queryRaw`
        SELECT id, title, venue, event_date, duration_minutes, category, club_name, capacity, registered_count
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

      if (!force) {
        const otherRegs = await tx.registration.findMany({
          where: { userId },
          include: {
            event: {
              select: {
                id: true,
                title: true,
                eventDate: true,
                durationMinutes: true,
                venue: true,
              },
            },
          },
        });

        const conflicts = findScheduleConflicts(
          {
            id: lockedEvent.id,
            eventDate: lockedEvent.event_date,
            durationMinutes: lockedEvent.duration_minutes,
          },
          otherRegs.map((r) => r.event).filter(Boolean)
        );

        if (conflicts.length > 0) {
          throw new ApiError(
            409,
            `Schedule conflict with "${conflicts[0].title}"`,
            { code: 'SCHEDULE_CONFLICT', conflicts }
          );
        }
      }

      if (Number(lockedEvent.registered_count) >= Number(lockedEvent.capacity)) {
        throw new ApiError(409, 'Sorry, this event is already at full capacity', {
          code: 'EVENT_FULL',
        });
      }

      // Clean up any existing waitlist entry for this user on this event
      await tx.waitlistEntry.deleteMany({
        where: { eventId, userId },
      });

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

      const waitlistCount = await tx.waitlistEntry.count({ where: { eventId } });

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
          durationMinutes: Number(lockedEvent.duration_minutes),
          category: lockedEvent.category,
          clubName: lockedEvent.club_name,
          capacity: Number(lockedEvent.capacity),
          registeredCount: Number(lockedEvent.registered_count) + 1,
          waitlistCount,
        },
      };
    });

    broadcastRealtimeEvent('event:updated', {
      eventId: result.event.id,
      registeredCount: result.event.registeredCount,
      capacity: result.event.capacity,
      waitlistCount: result.event.waitlistCount,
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

    const outcome = await prisma.$transaction(async (tx) => {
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

      // Atomic FIFO Waitlist Auto-Promotion inside the same locked transaction
      const nextWaitlisted = await tx.$queryRaw`
        SELECT w.id, w.user_id, u.name, u.email, u.roll_number
        FROM waitlist_entries w
        JOIN users u ON u.id = w.user_id
        WHERE w.event_id = ${eventId}
        ORDER BY w.created_at ASC
        LIMIT 1
        FOR UPDATE OF w
      `;

      let promoted = null;
      let nextRegisteredCount = Number(lockedEvent.registered_count);

      if (nextWaitlisted && nextWaitlisted.length > 0) {
        const candidate = nextWaitlisted[0];
        await tx.waitlistEntry.delete({ where: { id: candidate.id } });

        const newRegId = crypto.randomUUID();
        const { tokenString } = createSignedQrToken({
          registrationId: newRegId,
          eventId,
          userId: candidate.user_id,
        });

        const newRegistration = await tx.registration.create({
          data: {
            id: newRegId,
            eventId,
            userId: candidate.user_id,
            qrToken: tokenString,
          },
        });

        promoted = {
          student: {
            id: candidate.user_id,
            name: candidate.name,
            email: candidate.email,
            rollNumber: candidate.roll_number,
          },
          registration: newRegistration,
          event: {
            id: lockedEvent.id,
            title: lockedEvent.title,
            venue: lockedEvent.venue,
            eventDate: lockedEvent.event_date,
            clubName: lockedEvent.club_name,
          },
        };
      } else {
        await tx.$executeRaw`
          UPDATE events
          SET registered_count = GREATEST(registered_count - 1, 0), updated_at = NOW()
          WHERE id = ${eventId}
        `;
        nextRegisteredCount = Math.max(0, nextRegisteredCount - 1);
      }

      const waitlistCount = await tx.waitlistEntry.count({ where: { eventId } });

      return {
        eventId,
        eventTitle: lockedEvent.title,
        capacity: Number(lockedEvent.capacity),
        registeredCount: nextRegisteredCount,
        waitlistCount,
        promoted,
      };
    });

    if (outcome.promoted) {
      void sendTicketConfirmationEmail({
        student: outcome.promoted.student,
        event: outcome.promoted.event,
        registration: outcome.promoted.registration,
        promotedFromWaitlist: true,
      });

      broadcastRealtimeEvent('waitlist:promoted', {
        eventId: outcome.eventId,
        eventTitle: outcome.eventTitle,
        promotedUserId: outcome.promoted.student.id,
        promotedStudentName: outcome.promoted.student.name,
      });
    }

    broadcastRealtimeEvent('event:updated', {
      eventId: outcome.eventId,
      registeredCount: outcome.registeredCount,
      capacity: outcome.capacity,
      waitlistCount: outcome.waitlistCount,
    });

    return res.json({
      message: outcome.promoted
        ? 'Registration cancelled — #1 student on the waitlist was automatically promoted!'
        : 'Registration cancelled successfully',
      promotedStudent: outcome.promoted ? outcome.promoted.student.name : null,
    });
  } catch (err) {
    return next(err);
  }
});

// Join FIFO Waitlist
router.post('/:id/waitlist', authenticate, requireRole('STUDENT'), async (req, res, next) => {
  try {
    const eventId = req.params.id;
    const userId = req.user.id;

    const outcome = await prisma.$transaction(async (tx) => {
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
        where: { eventId_userId: { eventId, userId } },
      });
      if (existingReg) {
        throw new ApiError(409, 'You already have a confirmed seat for this event');
      }

      if (Number(lockedEvent.registered_count) < Number(lockedEvent.capacity)) {
        throw new ApiError(409, 'Seats are available — register directly to get your QR pass', {
          code: 'SEATS_AVAILABLE',
        });
      }

      const existingWait = await tx.waitlistEntry.findUnique({
        where: { eventId_userId: { eventId, userId } },
      });
      if (existingWait) {
        throw new ApiError(409, 'You are already on the waitlist for this event');
      }

      const entry = await tx.waitlistEntry.create({
        data: { eventId, userId },
      });

      const [position, waitlistCount] = await Promise.all([
        tx.waitlistEntry.count({
          where: { eventId, createdAt: { lte: entry.createdAt } },
        }),
        tx.waitlistEntry.count({ where: { eventId } }),
      ]);

      return {
        entry,
        position,
        waitlistCount,
        capacity: Number(lockedEvent.capacity),
        registeredCount: Number(lockedEvent.registered_count),
        eventTitle: lockedEvent.title,
      };
    });

    broadcastRealtimeEvent('event:updated', {
      eventId,
      registeredCount: outcome.registeredCount,
      capacity: outcome.capacity,
      waitlistCount: outcome.waitlistCount,
    });

    return res.status(201).json({
      message: `Added to waitlist at position #${outcome.position}. You'll be auto-promoted if a seat opens!`,
      position: outcome.position,
      waitlistCount: outcome.waitlistCount,
    });
  } catch (err) {
    if (err?.code === 'P2002') {
      return next(new ApiError(409, 'You are already on the waitlist for this event'));
    }
    return next(err);
  }
});

// Leave Waitlist
router.delete('/:id/waitlist', authenticate, requireRole('STUDENT'), async (req, res, next) => {
  try {
    const eventId = req.params.id;
    const userId = req.user.id;

    const existing = await prisma.waitlistEntry.findUnique({
      where: { eventId_userId: { eventId, userId } },
    });

    if (!existing) {
      throw new ApiError(404, 'Waitlist entry not found');
    }

    await prisma.waitlistEntry.delete({ where: { id: existing.id } });

    const [event, waitlistCount] = await Promise.all([
      prisma.event.findUnique({
        where: { id: eventId },
        select: { registeredCount: true, capacity: true },
      }),
      prisma.waitlistEntry.count({ where: { eventId } }),
    ]);

    broadcastRealtimeEvent('event:updated', {
      eventId,
      registeredCount: event?.registeredCount ?? 0,
      capacity: event?.capacity ?? 0,
      waitlistCount,
    });

    return res.json({ message: 'Removed from waitlist' });
  } catch (err) {
    return next(err);
  }
});

export default router;
