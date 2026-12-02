import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  MapPin,
  QrCode,
  RefreshCw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api/client';

export function StudentDashboard() {
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState('');
  const [clubFilter, setClubFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [busyEventId, setBusyEventId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/events');
      setEvents(data.events || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load events' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const clubs = useMemo(() => {
    const set = new Set(events.map((e) => e.clubName));
    return ['ALL', ...Array.from(set)];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (clubFilter !== 'ALL' && e.clubName !== clubFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q) ||
        e.clubName.toLowerCase().includes(q)
      );
    });
  }, [events, search, clubFilter]);

  async function handleRegister(eventId) {
    setBusyEventId(eventId);
    setFeedback(null);
    try {
      const data = await apiRequest(`/events/${eventId}/register`, { method: 'POST' });
      setFeedback({
        type: 'success',
        text: data.message || 'Registered! View your QR pass under My Tickets.',
      });
      await loadEvents();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not complete registration' });
      await loadEvents();
    } finally {
      setBusyEventId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5" />
            Campus Fest Season
          </div>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Explore Upcoming Campus Events</h1>
          <p className="mt-1 text-sm text-indigo-100">
            Reserve your seat with instant QR passes and real-time seat availability.
          </p>
        </div>

        <Link
          to="/tickets"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-sm hover:bg-indigo-50"
        >
          <QrCode className="h-4 w-4" />
          View My Tickets
        </Link>
      </div>

      {feedback && (
        <div
          className={`mb-6 flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <span>{feedback.text}</span>
          {feedback.type === 'success' && (
            <Link to="/tickets" className="font-semibold underline">
              Open My Tickets
            </Link>
          )}
        </div>
      )}

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events by title, club, or venue..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={clubFilter}
            onChange={(e) => setClubFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 shadow-sm focus:border-indigo-500 focus:outline-none"
          >
            {clubs.map((club) => (
              <option key={club} value={club}>
                {club === 'ALL' ? 'All Clubs' : club}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadEvents}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
            title="Refresh live seat counts"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <Calendar className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">No events found</h3>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your search filter or check back soon for new fest announcements.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredEvents.map((event) => {
            const isFull = event.remainingSeats <= 0;
            const fillPercent = Math.min(
              100,
              Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100)
            );

            return (
              <article
                key={event.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                      {event.clubName}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                        isFull
                          ? 'bg-red-50 text-red-700'
                          : event.remainingSeats <= 10
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {isFull ? 'Sold Out' : `${event.remainingSeats} seats left`}
                    </span>
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-slate-900">{event.title}</h2>
                  <p className="mt-2 line-clamp-3 text-sm text-slate-600">{event.description}</p>

                  <div className="mt-4 space-y-2 text-sm text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>
                        {new Date(event.eventDate).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>{event.venue}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>
                        {event.registeredCount} / {event.capacity} registered
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isFull ? 'bg-red-500' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${fillPercent}%` }}
                    />
                  </div>
                </div>

                <div className="mt-6 pt-2">
                  {event.isRegistered ? (
                    <Link
                      to="/tickets"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Registered &bull; View QR Pass
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={isFull || busyEventId === event.id}
                      onClick={() => handleRegister(event.id)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      {busyEventId === event.id
                        ? 'Reserving seat...'
                        : isFull
                          ? 'Event Full'
                          : 'Register & Get QR Pass'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
