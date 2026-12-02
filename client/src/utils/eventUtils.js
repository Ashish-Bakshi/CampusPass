export const CATEGORY_STYLES = {
  Hackathon: {
    badge:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/60',
    accent: 'from-violet-600 to-indigo-600',
    dot: 'bg-violet-500',
  },
  Cultural: {
    badge:
      'bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-950/60 dark:text-pink-300 dark:border-pink-800/60',
    accent: 'from-pink-600 to-rose-500',
    dot: 'bg-pink-500',
  },
  Workshop: {
    badge:
      'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800/60',
    accent: 'from-cyan-600 to-blue-600',
    dot: 'bg-cyan-500',
  },
  Talk: {
    badge:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    accent: 'from-amber-500 to-orange-600',
    dot: 'bg-amber-500',
  },
  Sports: {
    badge:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
    accent: 'from-emerald-600 to-teal-600',
    dot: 'bg-emerald-500',
  },
  General: {
    badge:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60',
    accent: 'from-indigo-600 to-violet-600',
    dot: 'bg-indigo-500',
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
    return { label: 'Live Now', state: 'live' };
  }
  if (now > end) {
    return { label: 'Completed', state: 'past' };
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
 * Plays synthesized Web Audio API chimes for Gate Scanner outcomes without external audio files.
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
