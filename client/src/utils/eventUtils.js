export const CATEGORY_STYLES = {
  Hackathon: {
    badge: 'border-[#E4E4E7] bg-[#F4F4F5] text-[#18181B]',
    dot: 'bg-[#0F172A]',
  },
  Cultural: {
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
    dot: 'bg-amber-600',
  },
  Workshop: {
    badge: 'border-blue-200 bg-blue-50 text-[#2563EB]',
    dot: 'bg-[#2563EB]',
  },
  Talk: {
    badge: 'border-[#E4E4E7] bg-white text-[#52525B]',
    dot: 'bg-[#52525B]',
  },
  Sports: {
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dot: 'bg-emerald-600',
  },
  General: {
    badge: 'border-[#E4E4E7] bg-white text-[#52525B]',
    dot: 'bg-[#0F172A]',
  },
};

export function getCategoryStyle(category) {
  return CATEGORY_STYLES[category] || CATEGORY_STYLES.General;
}

export function formatCountdown(dateStr, durationMinutes = 120) {
  const start = new Date(dateStr).getTime();
  if (Number.isNaN(start)) return { label: 'Upcoming', state: 'upcoming' };
  const now = Date.now();
  const end = start + durationMinutes * 60 * 1000;

  if (now >= start && now <= end) {
    return { label: 'Happening now', state: 'live' };
  }
  if (now > end) {
    return { label: 'Ended', state: 'past' };
  }

  const diffMs = start - now;
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);

  if (days >= 1) {
    return { label: `In ${days}d ${hours % 24}h`, state: 'upcoming' };
  }
  if (hours >= 1) {
    return { label: `In ${hours}h ${mins % 60}m`, state: 'soon' };
  }
  return { label: `In ${Math.max(1, mins)}m`, state: 'soon' };
}

export function downloadEventIcs(event) {
  const start = new Date(event.eventDate);
  const durationMs = Math.max(15, Number(event.durationMinutes) || 120) * 60 * 1000;
  const end = new Date(start.getTime() + durationMs);

  const fmt = (d) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');

  const escapeIcs = (str = '') =>
    String(str).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CampusPass//Event Calendar//EN',
    'BEGIN:VEVENT',
    `UID:${event.id}@campuspass.edu`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${escapeIcs(event.title)}`,
    `DESCRIPTION:${escapeIcs(`${event.clubName} — ${event.description}`)}`,
    `LOCATION:${escapeIcs(event.venue)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const slug = (event.title || 'event').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.download = `${slug}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Plays synthesized Web Audio API chimes for Gate Scanner outcomes.
 */
export function playScanFeedbackTone(color) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playNote = (freq, startOffset, duration, type = 'sine', gainVal = 0.12) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (color === 'green') {
      playNote(587.33, 0, 0.12, 'triangle', 0.14);
      playNote(880, 0.1, 0.22, 'triangle', 0.14);
    } else if (color === 'yellow') {
      playNote(440, 0, 0.12, 'sine', 0.12);
      playNote(440, 0.16, 0.14, 'sine', 0.12);
    } else {
      playNote(220, 0, 0.18, 'sawtooth', 0.08);
      playNote(175, 0.15, 0.24, 'sawtooth', 0.08);
    }

    setTimeout(() => {
      void ctx.close();
    }, 800);
  } catch {
    // Audio playback blocked or unavailable
  }
}
