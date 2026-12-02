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
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
      <div className="flex h-full w-full max-w-lg flex-col justify-between overflow-y-auto border-l border-[#E4E4E7] bg-white animate-fadeIn">
        <div>
          <div className="border-b border-[#E4E4E7] p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-0.5 text-xs font-medium text-[#18181B]">
                  {event.clubName}
                </span>
                <span className={`rounded-md border px-2 py-0.5 text-xs font-medium ${catStyle.badge}`}>
                  {event.category || 'General'}
                </span>
                <span className="font-mono text-xs text-[#2563EB]">{countdown.label}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-md p-1.5 text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#18181B]">
              {event.title}
            </h2>
            {event.organizer?.name && (
              <p className="mt-1.5 text-xs text-[#52525B]">
                Hosted by <span className="font-medium text-[#18181B]">{event.organizer.name}</span>
              </p>
            )}
          </div>

          <div className="divide-y divide-[#E4E4E7]">
            {event.conflicts?.length > 0 && !event.isRegistered && (
              <div className="flex items-start gap-3 bg-amber-50/70 px-6 py-4 text-sm text-amber-900 sm:px-8">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-semibold">Schedule overlap</p>
                  <p className="mt-0.5 text-xs text-amber-800">
                    Overlaps with your registered event &ldquo;{event.conflicts[0].title}&rdquo;.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 p-6 sm:grid-cols-2 sm:p-8">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#52525B]">
                  <Calendar className="h-3.5 w-3.5" />
                  Date &amp; Time
                </div>
                <div className="mt-1.5 text-sm font-semibold text-[#18181B]">
                  {new Date(event.eventDate).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </div>
                <div className="mt-0.5 font-mono text-xs text-[#52525B]">
                  {event.durationMinutes || 120} minutes
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#52525B]">
                  <MapPin className="h-3.5 w-3.5" />
                  Venue
                </div>
                <div className="mt-1.5 text-sm font-semibold text-[#18181B]">{event.venue}</div>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                About this event
              </h3>
              <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-[#18181B]">
                {event.description}
              </p>
            </div>

            <div className="p-6 sm:p-8">
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#18181B]">
                  <Users className="h-4 w-4 text-[#52525B]" />
                  Seat availability
                </span>
                <span className="font-mono text-xs font-semibold text-[#18181B]">
                  {event.registeredCount} / {event.capacity} ({pct}%)
                </span>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E4E4E7]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isFull ? 'bg-red-600' : 'bg-[#0F172A]'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-[#52525B]">
                <span>
                  {isFull ? 'Waitlist open' : `${event.remainingSeats} seats remaining`}
                </span>
                {event.waitlistCount > 0 && (
                  <span className="font-mono text-amber-700">
                    {event.waitlistCount} on waitlist
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => downloadEventIcs(event)}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#E4E4E7] bg-white px-4 py-2 text-sm font-medium text-[#18181B] hover:bg-[#F4F4F5]"
              >
                <CalendarPlus className="h-4 w-4 text-[#52525B]" />
                Add to Calendar (.ics)
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-[#E4E4E7] bg-[#FAFAFA] p-6">
          {event.isRegistered ? (
            <Link
              to="/tickets"
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              Registered · View Digital Pass
            </Link>
          ) : event.isWaitlisted ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onLeaveWaitlist(event.id)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Clock className="h-4 w-4" />
              )}
              On Waitlist (#{event.waitlistPosition}) · Leave Waitlist
            </button>
          ) : isFull ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onJoinWaitlist(event.id)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E293B] disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Hourglass className="h-4 w-4" />
              )}
              {busy ? 'Joining waitlist...' : `Join Waitlist (${event.waitlistCount} waiting)`}
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => onRegister(event)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E293B] disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy ? 'Reserving seat...' : 'Reserve Seat & Get Pass'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
