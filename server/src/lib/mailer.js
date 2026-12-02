import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter = null;
let transporterMode = 'uninitialized';

async function getTransporter() {
  if (cachedTransporter) {
    return { transporter: cachedTransporter, mode: transporterMode };
  }

  if (env.smtpHost && env.smtpUser && env.smtpPass) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
    transporterMode = 'smtp';
    return { transporter: cachedTransporter, mode: transporterMode };
  }

  // Local development fallback: attempt Ethereal test account, else stream to console
  try {
    const testAccount = await nodemailer.createTestAccount();
    cachedTransporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    transporterMode = 'ethereal';
    return { transporter: cachedTransporter, mode: transporterMode };
  } catch {
    cachedTransporter = nodemailer.createTransport({
      jsonTransport: true,
    });
    transporterMode = 'console';
    return { transporter: cachedTransporter, mode: transporterMode };
  }
}

export async function sendTicketConfirmationEmail({
  student,
  event,
  registration,
  promotedFromWaitlist = false,
}) {
  try {
    const { transporter, mode } = await getTransporter();
    const formattedDate = new Date(event.eventDate).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const subjectPrefix = promotedFromWaitlist
      ? 'CampusPass Waitlist Promoted — Seat Confirmed'
      : 'CampusPass Ticket Confirmed';

    const info = await transporter.sendMail({
      from: env.smtpFrom,
      to: student.email,
      subject: `${subjectPrefix}: ${event.title}`,
      text: [
        `Hi ${student.name},`,
        '',
        promotedFromWaitlist
          ? `Great news! A seat opened up and you were automatically promoted from the waitlist for "${event.title}" (${event.clubName}).`
          : `Your registration for "${event.title}" (${event.clubName}) is confirmed!`,
        `Venue: ${event.venue}`,
        `Date & Time: ${formattedDate}`,
        `Registration ID: ${registration.id}`,
        '',
        'Present your QR pass on the "My Tickets" page at the event gate.',
        '',
        `QR Token Payload: ${registration.qrToken}`,
      ].join('\n'),
      html: `
        <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #4f46e5; margin-top: 0;">${promotedFromWaitlist ? 'Waitlist Promoted — Digital Ticket' : 'CampusPass Digital Ticket'}</h2>
          <p>Hi <strong>${student.name}</strong>${student.rollNumber ? ` (${student.rollNumber})` : ''},</p>
          <p>${
            promotedFromWaitlist
              ? `A spot opened up and you have been automatically promoted from the waitlist for <strong>${event.title}</strong> hosted by <strong>${event.clubName}</strong>.`
              : `Your seat is confirmed for <strong>${event.title}</strong> hosted by <strong>${event.clubName}</strong>.`
          }</p>
          <div style="background: #f8fafc; padding: 14px; border-radius: 8px; margin: 16px 0;">
            <p style="margin: 4px 0;"><strong>Venue:</strong> ${event.venue}</p>
            <p style="margin: 4px 0;"><strong>Date &amp; Time:</strong> ${formattedDate}</p>
            <p style="margin: 4px 0;"><strong>Ticket ID:</strong> <code>${registration.id}</code></p>
          </div>
          <p style="color: #475569; font-size: 14px;">Open the <strong>My Tickets</strong> page in CampusPass to display your scannable QR code at the gate.</p>
        </div>
      `,
    });

    if (mode === 'ethereal') {
      const previewUrl = nodemailer.getTestMessageUrl(info);
      console.log(`[Mailer:Ethereal] Confirmation sent to ${student.email}. Preview: ${previewUrl}`);
    } else if (mode === 'console') {
      console.log(`[Mailer:ConsoleFallback] Ticket email prepared for ${student.email} (Registration ${registration.id})`);
    } else {
      console.log(`[Mailer:SMTP] Confirmation sent to ${student.email} (${info.messageId})`);
    }
  } catch (err) {
    console.warn(`[Mailer] Failed to send email to ${student.email}:`, err.message);
  }
}
