import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role } from '@prisma/client';
import { createSignedQrToken } from '../src/lib/qr.js';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding CampusPass demo data...');

  const organizerPasswordHash = await bcrypt.hash('Organizer@123', 10);
  const studentPasswordHash = await bcrypt.hash('Student@123', 10);

  const organizer = await prisma.user.upsert({
    where: { email: 'organizer@campuspass.edu' },
    update: {
      name: 'Priya Sharma',
      passwordHash: organizerPasswordHash,
      role: Role.ORGANIZER,
      rollNumber: null,
    },
    create: {
      name: 'Priya Sharma',
      email: 'organizer@campuspass.edu',
      passwordHash: organizerPasswordHash,
      role: Role.ORGANIZER,
      rollNumber: null,
    },
  });

  const student1 = await prisma.user.upsert({
    where: { email: 'aarav@campuspass.edu' },
    update: {
      name: 'Aarav Mehta',
      passwordHash: studentPasswordHash,
      role: Role.STUDENT,
      rollNumber: 'CS23B1001',
    },
    create: {
      name: 'Aarav Mehta',
      email: 'aarav@campuspass.edu',
      passwordHash: studentPasswordHash,
      role: Role.STUDENT,
      rollNumber: 'CS23B1001',
    },
  });

  const student2 = await prisma.user.upsert({
    where: { email: 'diya@campuspass.edu' },
    update: {
      name: 'Diya Nair',
      passwordHash: studentPasswordHash,
      role: Role.STUDENT,
      rollNumber: 'EC23B1042',
    },
    create: {
      name: 'Diya Nair',
      email: 'diya@campuspass.edu',
      passwordHash: studentPasswordHash,
      role: Role.STUDENT,
      rollNumber: 'EC23B1042',
    },
  });

  const now = Date.now();
  const daysFromNow = (days, hour = 10) => {
    const d = new Date(now + days * 24 * 60 * 60 * 1000);
    d.setHours(hour, 0, 0, 0);
    return d;
  };

  const sampleEvents = [
    {
      id: '11111111-1111-4111-8111-111111111101',
      title: 'TechNova 24-Hour Hackathon',
      description:
        'Build innovative campus solutions with your team across AI, FinTech, and Sustainability tracks. Mentorship, midnight snacks, and prizes worth Rs. 50,000 included.',
      venue: 'Main Auditorium & Innovation Lab',
      eventDate: daysFromNow(5, 9),
      durationMinutes: 360,
      category: 'Hackathon',
      clubName: 'ACM Student Chapter',
      capacity: 120,
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      title: 'Rhythm & Sparks: Cultural Fest Night',
      description:
        'An evening of live indie bands, contemporary dance showcases, and beatboxing battles under the stars. Carry your digital QR pass for express gate entry.',
      venue: 'Open Air Amphitheatre',
      eventDate: daysFromNow(8, 18),
      durationMinutes: 180,
      category: 'Cultural',
      clubName: 'Cultural & Music Society',
      capacity: 250,
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      title: 'Hands-On Robotics & ROS2 Bootcamp',
      description:
        'Learn autonomous navigation, sensor fusion, and embedded control with hardware kits provided on-site. Limited seats for focused lab mentoring.',
      venue: 'Block C — Robotics Seminar Hall',
      eventDate: daysFromNow(12, 14),
      durationMinutes: 150,
      category: 'Workshop',
      clubName: 'Robotics & Automation Club',
      capacity: 40,
    },
    {
      id: '11111111-1111-4111-8111-111111111104',
      title: 'AI Systems & Product Design Lightning Lab',
      description:
        'Intimate 1-seat-per-demo showcase & design critique session! Ideal for testing CampusPass atomic waitlist auto-promotion when full.',
      venue: 'Design Studio 204',
      eventDate: daysFromNow(5, 11),
      durationMinutes: 90,
      category: 'Talk',
      clubName: 'IEEE Computer Society',
      capacity: 1,
    },
  ];

  for (const evt of sampleEvents) {
    await prisma.event.upsert({
      where: { id: evt.id },
      update: {
        title: evt.title,
        description: evt.description,
        venue: evt.venue,
        eventDate: evt.eventDate,
        durationMinutes: evt.durationMinutes,
        category: evt.category,
        clubName: evt.clubName,
        capacity: evt.capacity,
        organizerId: organizer.id,
      },
      create: {
        ...evt,
        registeredCount: 0,
        organizerId: organizer.id,
      },
    });
  }

  // Ensure student1 has one sample ticket for Event 1 so Tickets & Gate Scanner work out of the box
  const firstEventId = sampleEvents[0].id;
  await prisma.$transaction(async (tx) => {
    const existingReg = await tx.registration.findUnique({
      where: {
        eventId_userId: {
          eventId: firstEventId,
          userId: student1.id,
        },
      },
    });

    if (!existingReg) {
      const registrationId = crypto.randomUUID();
      const { tokenString } = createSignedQrToken({
        registrationId,
        eventId: firstEventId,
        userId: student1.id,
      });

      await tx.registration.create({
        data: {
          id: registrationId,
          eventId: firstEventId,
          userId: student1.id,
          qrToken: tokenString,
        },
      });

      await tx.event.update({
        where: { id: firstEventId },
        data: { registeredCount: { increment: 1 } },
      });
    }

    // Seed Event 4 (capacity 1) with student2 so student1 sees a live waitlist & schedule conflict demo
    const fullEventId = sampleEvents[3].id;
    const existingFullReg = await tx.registration.findUnique({
      where: {
        eventId_userId: {
          eventId: fullEventId,
          userId: student2.id,
        },
      },
    });

    if (!existingFullReg) {
      const regId2 = crypto.randomUUID();
      const { tokenString: token2 } = createSignedQrToken({
        registrationId: regId2,
        eventId: fullEventId,
        userId: student2.id,
      });

      await tx.registration.create({
        data: {
          id: regId2,
          eventId: fullEventId,
          userId: student2.id,
          qrToken: token2,
        },
      });

      await tx.event.update({
        where: { id: fullEventId },
        data: { registeredCount: { increment: 1 } },
      });
    }
  });

  console.log('Seed complete!');
  console.log('Demo Organizer: organizer@campuspass.edu / Organizer@123');
  console.log('Demo Student 1: aarav@campuspass.edu / Student@123 (Roll: CS23B1001)');
  console.log('Demo Student 2: diya@campuspass.edu / Student@123 (Roll: EC23B1042)');
  void student2;
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
