import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Hourglass,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  QrCode,
  Radio,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import { EventCardSkeleton, TopProgressBar } from '../components/BrandLoader';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EventDetailDrawer } from '../components/EventDetailDrawer';
import { formatCountdown, getCategoryStyle } from '../utils/eventUtils';

export function StudentDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState('');
  const [clubFilter, setClubFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('date');
  const [viewMode, setViewMode] = useState('grid');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyEventId, setBusyEventId] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [conflictPrompt, setConflictPrompt] = useState(null);

  const loadEvents = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const data = await apiRequest('/events');
      const list = data.events || [];
      setEvents(list);
      setSelectedEvent((prev) => (prev ? list.find((e) => e.id === prev.id) || null : null));
    } catch (err) {
      toast({
        type: 'error',
        title: 'Unable to load events',
        message: err.message || 'Please check your connection and try again.',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const { status: sseStatus } = useRealtimeEvents({
    onEventCreated: () => void loadEvents({ silent: true }),
    onEventUpdated: () => void loadEvents({ silent: true }),
    onEventDeleted: () => void loadEvents({ silent: true }),
    onWaitlistPromoted: (data) => {
      if (data.promotedUserId === user?.id) {
        toast({
          type: 'success',
          title: 'Waitlist Promoted!',
          message: `A seat opened up for "${data.eventTitle}". Your digital QR pass is ready!`,
          duration: 6000,
        });
      }
      void loadEvents({ silent: true });
    },
  });

  const clubs = useMemo(() => {
    const set = new Set(events.map((e) => e.clubName));
    return ['ALL', ...Array.from(set)];
  }, [events]);

  const stats = useMemo(() => {
    const totalEvents = events.length;
    const openSeats = events.reduce((acc, e) => acc + (e.remainingSeats || 0), 0);
    const myPasses = events.filter((e) => e.isRegistered).length;
    return { totalEvents, openSeats, myPasses };
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = events.filter((e) => {
      if (clubFilter !== 'ALL' && e.clubName !== clubFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q) ||
        e.clubName.toLowerCase().includes(q) ||
        (e.category || '').toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === 'filling') {
      sorted.sort((a, b) => {
        const pctA = a.registeredCount / Math.max(1, a.capacity);
        const pctB = b.registeredCount / Math.max(1, b.capacity);
        return pctB - pctA;
      });
    } else if (sortBy === 'seats') {
      sorted.sort((a, b) => b.remainingSeats - a.remainingSeats);
    } else if (sortBy === 'popular') {
      sorted.sort((a, b) => b.registeredCount - a.registeredCount);
    } else {
      sorted.sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));
    }
    return sorted;
  }, [events, search, clubFilter, sortBy]);

  async function executeRegister(eventId, force = false) {
    setBusyEventId(eventId);
    try {
      const data = await apiRequest(`/events/${eventId}/register`, {
        method: 'POST',
        body: force ? { force: true } : {},
      });
      toast({
        type: 'success',
        title: 'Seat Reserved!',
        message: data.message || 'Your HMAC-signed QR pass is ready under My Tickets.',
      });
      await loadEvents({ silent: true });
    } catch (err) {
      if (err.data?.details?.code === 'SCHEDULE_CONFLICT') {
        const evt = events.find((e) => e.id === eventId);
        setConflictPrompt({
          event: evt,
          conflicts: err.data.details.conflicts || [],
        });
      } else {
        toast({
          type: 'error',
          title: 'Registration failed',
          message: err.message || 'Could not complete registration.',
        });
        await loadEvents({ silent: true });
      }
    } finally {
      setBusyEventId(null);
    }
  }

  function handleRegisterClick(event) {
    if (event.conflicts?.length > 0) {
      setConflictPrompt({ event, conflicts: event.conflicts });
      return;
    }
    void executeRegister(event.id, false);
  }

  async function handleJoinWaitlist(eventId) {
    setBusyEventId(eventId);
    try {
      const data = await apiRequest(`/events/${eventId}/waitlist`, { method: 'POST' });
      toast({
        type: 'info',
        title: `Waitlist Position #${data.position}`,
        message: data.message,
      });
      await loadEvents({ silent: true });
    } catch (err) {
      toast({
        type: 'error',
        title: 'Could not join waitlist',
        message: err.message || 'Please try again.',
      });
      await loadEvents({ silent: true });
    } finally {
      setBusyEventId(null);
    }
  }

  async function handleLeaveWaitlist(eventId) {
    setBusyEventId(eventId);
    try {
      await apiRequest(`/events/${eventId}/waitlist`, { method: 'DELETE' });
      toast({
        type: 'info',
        title: 'Waitlist Updated',
        message: 'Removed from the waitlist queue.',
      });
      await loadEvents({ silent: true });
    } catch (err) {
      toast({
        type: 'error',
        title: 'Failed to leave waitlist',
        message: err.message,
      });
    } finally {
      setBusyEventId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <TopProgressBar active={refreshing || Boolean(busyEventId)} />

      {/* Hero Banner */}
      <div className="relative mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-6 text-white shadow-xl shadow-indigo-500/20 sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/10 blur-2xl animate-floatSlow" />
        <div className="pointer-events-none absolute -bottom-14 left-1/3 h-48 w-48 rounded-full bg-cyan-300/15 blur-2xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
                <Sparkles className="h-3.5 w-3.5" />
                Campus Fest Season
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1 text-xs font-medium backdrop-blur">
                <Radio
                  className={`h-3 w-3 ${
                    sseStatus === 'live' ? 'animate-pulse text-emerald-300' : 'text-amber-300'
                  }`}
                />
                {sseStatus === 'live' ? 'Live Seat Sync' : 'Syncing...'}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl">
              Explore Upcoming Campus Events
            </h1>
            <p className="mt-2 text-sm text-indigo-100 sm:text-base">
              Concurrency-safe seat reservations, automatic FIFO waitlists, and instant HMAC-signed
              QR passes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="grid grid-cols-3 gap-2.5 rounded-2xl bg-white/10 p-3 backdrop-blur-md">
              <div className="px-2 text-center">
                <div className="text-xl font-extrabold">
                  <AnimatedNumber value={stats.totalEvents} />
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-100">
                  Events
                </div>
              </div>
              <div className="border-x border-white/15 px-3 text-center">
                <div className="text-xl font-extrabold">
                  <AnimatedNumber value={stats.openSeats} />
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-100">
                  Open Seats
                </div>
              </div>
              <div className="px-2 text-center">
                <div className="text-xl font-extrabold">
                  <AnimatedNumber value={stats.myPasses} />
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-100">
                  My Passes
                </div>
              </div>
            </div>

            <Link
              to="/tickets"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-indigo-700 shadow-lg transition hover:-translate-y-0.5 hover:bg-indigo-50"
            >
              <QrCode className="h-4 w-4" />
              My Passes
            </Link>
          </div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, club, category, or venue..."
            className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-10 text-sm shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3 top-2.5 rounded-lg p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="date">Sort: Soonest First</option>
            <option value="filling">Sort: Filling Fast</option>
            <option value="seats">Sort: Most Open Seats</option>
            <option value="popular">Sort: Most Popular</option>
          </select>

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'grid'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'timeline'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Schedule
            </button>
          </div>
        </div>
      </div>

      {/* Club Filter Pills */}
      {clubs.length > 1 && (
        <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-1">
          {clubs.map((club) => (
            <button
              key={club}
              type="button"
              onClick={() => setClubFilter(club)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                clubFilter === club
                  ? 'bg-slate-900 text-white shadow-sm dark:bg-indigo-600'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {club === 'ALL' ? 'All Clubs' : club}
            </button>
          ))}
        </div>
      )}

      {/* Event List */}
      {loading ? (
        <EventCardSkeleton count={3} />
      ) : filteredEvents.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <Calendar className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            No matching events found
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Try clearing your search filter or switching club tags.
          </p>
        </div>
      ) : viewMode === 'timeline' ? (
        <div className="relative space-y-4 pl-6 before:absolute before:bottom-3 before:left-2.5 before:top-3 before:w-0.5 before:bg-indigo-200 dark:before:bg-indigo-900/60">
          {filteredEvents.map((event, idx) => {
            const cat = getCategoryStyle(event.category);
            const countdown = formatCountdown(event.eventDate, event.durationMinutes);
            const isFull = event.remainingSeats <= 0;
            const isBusy = busyEventId === event.id;

            return (
              <div
                key={event.id}
                style={{ animationDelay: `${idx * 45}ms` }}
                className="relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md animate-fadeSlideUp dark:border-slate-800 dark:bg-slate-900"
              >
                <span
                  className={`absolute -left-[22px] top-6 h-3.5 w-3.5 rounded-full ring-4 ring-slate-50 dark:ring-slate-950 ${cat.dot}`}
                />
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {new Date(event.eventDate).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {event.durationMinutes || 120}m
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 font-semibold ${cat.badge}`}>
                        {event.category || 'General'}
                      </span>
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {countdown.label}
                      </span>
                      {event.conflicts?.length > 0 && !event.isRegistered && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                          <AlertTriangle className="h-3 w-3" />
                          Clash with {event.conflicts[0].title}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedEvent(event)}
                      className="group inline-flex items-center gap-1.5 text-left text-lg font-bold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                    >
                      {event.title}
                      <ArrowUpRight className="h-4 w-4 opacity-0 transition group-hover:opacity-100" />
                    </button>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {event.clubName}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {event.venue}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {event.registeredCount}/{event.capacity} seats
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedEvent(event)}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Details
                    </button>

                    {event.isRegistered ? (
                      <Link
                        to="/tickets"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        View Pass
                      </Link>
                    ) : event.isWaitlisted ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleLeaveWaitlist(event.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800"
                      >
                        {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                        Waitlist #{event.waitlistPosition}
                      </button>
                    ) : isFull ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleJoinWaitlist(event.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                      >
                        {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Join Waitlist
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRegisterClick(event)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Reserve Seat
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredEvents.map((event, idx) => {
            const isFull = event.remainingSeats <= 0;
            const fillPercent = Math.min(
              100,
              Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100)
            );
            const cat = getCategoryStyle(event.category);
            const countdown = formatCountdown(event.eventDate, event.durationMinutes);
            const isBusy = busyEventId === event.id;

            return (
              <article
                key={event.id}
                style={{ animationDelay: `${idx * 55}ms` }}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-xl animate-fadeSlideUp dark:border-slate-800 dark:bg-slate-900"
              >
                <div className={`h-1.5 w-full bg-gradient-to-r ${cat.accent}`} />

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cat.badge}`}
                      >
                        {event.category || 'General'}
                      </span>

                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isFull
                            ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                            : event.remainingSeats <= 10
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        {isFull ? 'Sold Out' : `${event.remainingSeats} seats left`}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        {event.clubName}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono font-medium">
                        <CalendarClock className="h-3.5 w-3.5" />
                        {countdown.label}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedEvent(event)}
                      className="mt-2 text-left"
                    >
                      <h2 className="text-lg font-bold text-slate-900 transition-colors group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                        {event.title}
                      </h2>
                    </button>

                    <p className="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
                      {event.description}
                    </p>

                    {event.conflicts?.length > 0 && !event.isRegistered && (
                      <div className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        Overlaps with {event.conflicts[0].title}
                      </div>
                    )}

                    <div className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                        <span>
                          {new Date(event.eventDate).toLocaleString(undefined, {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}{' '}
                          ({event.durationMinutes || 120}m)
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                        <span className="truncate">{event.venue}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2">
                          <Users className="h-4 w-4 shrink-0 text-slate-400" />
                          <span>
                            {event.registeredCount} / {event.capacity} registered
                          </span>
                        </span>
                        {event.waitlistCount > 0 && (
                          <span className="font-semibold text-amber-600 dark:text-amber-400">
                            {event.waitlistCount} waitlisted
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isFull
                            ? 'bg-red-500'
                            : 'bg-gradient-to-r from-indigo-600 to-violet-500'
                        }`}
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setSelectedEvent(event)}
                      className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Details
                    </button>

                    {event.isRegistered ? (
                      <Link
                        to="/tickets"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Registered &bull; Pass
                      </Link>
                    ) : event.isWaitlisted ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleLeaveWaitlist(event.id)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-60 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                        Waitlist #{event.waitlistPosition}
                      </button>
                    ) : isFull ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleJoinWaitlist(event.id)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-600 disabled:opacity-60"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Hourglass className="h-3.5 w-3.5" />
                        )}
                        {isBusy ? 'Joining...' : 'Join Waitlist'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRegisterClick(event)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                      >
                        {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {isBusy ? 'Reserving...' : 'Reserve Seat'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <EventDetailDrawer
        event={selectedEvent}
        busy={Boolean(selectedEvent && busyEventId === selectedEvent.id)}
        onClose={() => setSelectedEvent(null)}
        onRegister={handleRegisterClick}
        onJoinWaitlist={handleJoinWaitlist}
        onLeaveWaitlist={handleLeaveWaitlist}
      />

      <ConfirmDialog
        open={Boolean(conflictPrompt)}
        variant="warning"
        title="Schedule Conflict Detected"
        description={
          conflictPrompt
            ? `"${conflictPrompt.event?.title}" overlaps with your registered event "${conflictPrompt.conflicts[0]?.title}". Do you still want to reserve a seat?`
            : ''
        }
        confirmLabel="Reserve Anyway"
        cancelLabel="Cancel"
        loading={Boolean(conflictPrompt && busyEventId === conflictPrompt.event?.id)}
        onCancel={() => setConflictPrompt(null)}
        onConfirm={async () => {
          const targetId = conflictPrompt?.event?.id;
          setConflictPrompt(null);
          if (targetId) await executeRegister(targetId, true);
        }}
      />
    </div>
  );
}
