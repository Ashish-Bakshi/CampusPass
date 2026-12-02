import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Hourglass,
  Loader2,
  MapPin,
  Users,
  X,
} from 'lucide-react';
import { downloadEventIcs, formatCountdown, getCategoryStyle } from '../utils/eventUtils';

export function EventDetailDrawer({
  event,
  busy,
  onClose,
  onRegister,
  onJoinWaitlist,
  onLeaveWaitlist,
}) {
  if (!event) return null;

  const catStyle = getCategoryStyle(event.category);
  const countdown = formatCountdown(event.eventDate, event.durationMinutes);
  const isFull = event.remainingSeats <= 0;
  const pct = Math.min(100, Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm">
      <div
        className="flex h-full w-full max-w-lg flex-col justify-between overflow-y-auto border-l border-slate-200 bg-white shadow-2xl animate-fadeSlideUp dark:border-slate-800 dark:bg-slate-900"
      >
        <div>
          <div className={`relative bg-gradient-to-br ${catStyle.accent} p-6 text-white`}>
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 rounded-xl bg-white/15 p-2 text-white backdrop-blur hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex flex-wrap items-center gap-2 pr-10">
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur">
                {event.clubName}
              </span>
              <span className="rounded-full bg-black/20 px-2.5 py-1 text-xs font-semibold">
                {event.category || 'General'}
              </span>
              <span className="rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-slate-900">
                {countdown.label}
              </span>
            </div>

            <h2 className="mt-4 text-2xl font-extrabold leading-tight">{event.title}</h2>
            {event.organizer?.name && (
              <p className="mt-1.5 text-xs text-white/80">
                Organized by <span className="font-semibold text-white">{event.organizer.name}</span>
              </p>
            )}
          </div>

          <div className="space-y-6 p-6">
            {event.conflicts?.length > 0 && !event.isRegistered && (
              <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="font-bold">Schedule Overlap Detected</p>
                  <p className="mt-0.5 text-xs">
                    Overlaps with your registered event{' '}
                    <span className="font-semibold">&ldquo;{event.conflicts[0].title}&rdquo;</span>.
                    You can still confirm if you intend to split time.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                  Date &amp; Time
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {new Date(event.eventDate).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Duration: {event.durationMinutes || 120} mins
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                  Venue
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {event.venue}
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                About This Event
              </h3>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {event.description}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                  <Users className="h-4 w-4 text-indigo-500" />
                  Live Seat Occupancy
                </span>
                <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  {event.registeredCount} / {event.capacity} ({pct}%)
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isFull ? 'bg-red-500' : 'bg-gradient-to-r from-indigo-600 to-violet-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {isFull ? 'Waitlist active' : `${event.remainingSeats} seats remaining`}
                </span>
                {event.waitlistCount > 0 && (
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    {event.waitlistCount} in FIFO waitlist
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => downloadEventIcs(event)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <CalendarPlus className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Add to Calendar (.ics)
            </button>
          </div>
        </div>

        <div className="border-t border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900">
          {event.isRegistered ? (
            <Link
              to="/tickets"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              Registered &bull; Open Digital QR Pass
            </Link>
          ) : event.isWaitlisted ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onLeaveWaitlist(event.id)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Clock className="h-4 w-4" />
              )}
              Waitlisted (#{event.waitlistPosition}) &bull; Leave Queue
            </button>
          ) : isFull ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onJoinWaitlist(event.id)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-amber-600 disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Hourglass className="h-4 w-4" />
              )}
              {busy
                ? 'Joining Waitlist...'
                : `Join Auto-Promote Waitlist (${event.waitlistCount} waiting)`}
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => onRegister(event)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy ? 'Reserving seat...' : 'Reserve Seat & Mint QR Pass'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
