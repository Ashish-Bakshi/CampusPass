import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Hourglass,
  List,
  Loader2,
  MapPin,
  QrCode,
  Rows3,
  Search,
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
  const [viewMode, setViewMode] = useState('list');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyEventId, setBusyEventId] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [conflictPrompt, setConflictPrompt] = useState(null);

  const loadEvents = useCallback(
    async ({ silent = false } = {}) => {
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
    },
    [toast]
  );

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
          title: 'Seat confirmed from waitlist',
          message: `A spot opened up for "${data.eventTitle}". Your digital pass is ready.`,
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
        title: 'Seat reserved',
        message: data.message || 'Your pass is ready under My Passes.',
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
        title: `Waitlist position #${data.position}`,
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
        title: 'Waitlist updated',
        message: 'Removed from the waitlist.',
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

  const firstName = user?.name?.split(' ')[0] || 'Student';

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <TopProgressBar active={refreshing || Boolean(busyEventId)} />

      {/* Editorial Header */}
      <div className="mb-8 flex flex-col gap-4 border-b border-[#E4E4E7] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#52525B]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                sseStatus === 'live' ? 'bg-[#2563EB]' : 'bg-amber-500'
              }`}
            />
            <span>{sseStatus === 'live' ? 'Live seat availability' : 'Updating...'}</span>
            {user?.rollNumber && (
              <>
                <span>·</span>
                <span className="font-mono">{user.rollNumber}</span>
              </>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Browse upcoming campus events, reserve seats, and manage your digital passes.
          </p>
        </div>

        <Link
          to="/tickets"
          className="inline-flex items-center justify-center gap-2 self-start rounded-md bg-[#0F172A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E293B] sm:self-auto"
        >
          <QrCode className="h-4 w-4" />
          My Passes ({stats.myPasses})
        </Link>
      </div>

      {/* Hairline Summary Strip */}
      <div className="mb-8 grid grid-cols-3 divide-x divide-[#E4E4E7] rounded-lg border border-[#E4E4E7] bg-white">
        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-[#52525B]">Upcoming Events</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#18181B]">
            <AnimatedNumber value={stats.totalEvents} />
          </div>
        </div>
        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-[#52525B]">Available Seats</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#2563EB]">
            <AnimatedNumber value={stats.openSeats} />
          </div>
        </div>
        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-[#52525B]">Your Passes</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#18181B]">
            <AnimatedNumber value={stats.myPasses} />
          </div>
        </div>
      </div>

      {/* Filters & Controls */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#A1A1AA]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events by title, club, category, or venue..."
            className="w-full rounded-md border border-[#E4E4E7] bg-white py-2 pl-9 pr-9 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#0F172A] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-2 rounded p-0.5 text-[#52525B] hover:bg-[#F4F4F5]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm font-medium text-[#18181B] focus:border-[#0F172A] focus:outline-none"
          >
            <option value="date">Soonest first</option>
            <option value="filling">Filling fast</option>
            <option value="seats">Most open seats</option>
            <option value="popular">Most popular</option>
          </select>

          <div className="inline-flex rounded-md border border-[#E4E4E7] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              <Rows3 className="h-3.5 w-3.5" />
              Directory
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'timeline'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Schedule
            </button>
          </div>
        </div>
      </div>

      {/* Club Filter Tabs */}
      {clubs.length > 1 && (
        <div className="mb-6 flex items-center gap-1.5 overflow-x-auto pb-1">
          {clubs.map((club) => (
            <button
              key={club}
              type="button"
              onClick={() => setClubFilter(club)}
              className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                clubFilter === club
                  ? 'bg-[#0F172A] text-white'
                  : 'border border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]'
              }`}
            >
              {club === 'ALL' ? 'All Clubs' : club}
            </button>
          ))}
        </div>
      )}

      {/* Event Content */}
      {loading ? (
        <EventCardSkeleton count={4} />
      ) : filteredEvents.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#E4E4E7] bg-white py-16 text-center">
          <Calendar className="mx-auto h-8 w-8 text-[#A1A1AA]" />
          <h3 className="mt-3 text-sm font-semibold text-[#18181B]">No matching events found</h3>
          <p className="mt-1 text-xs text-[#52525B]">
            Try clearing your search or switching to All Clubs.
          </p>
        </div>
      ) : viewMode === 'timeline' ? (
        <div className="relative space-y-4 pl-6 before:absolute before:bottom-3 before:left-2 before:top-3 before:w-px before:bg-[#E4E4E7]">
          {filteredEvents.map((event) => {
            const cat = getCategoryStyle(event.category);
            const countdown = formatCountdown(event.eventDate, event.durationMinutes);
            const isFull = event.remainingSeats <= 0;
            const isBusy = busyEventId === event.id;

            return (
              <div
                key={event.id}
                className="relative rounded-lg border border-[#E4E4E7] bg-white p-6 transition-colors hover:border-[#D4D4D8]"
              >
                <span
                  className={`absolute -left-[21px] top-7 h-2.5 w-2.5 rounded-full ring-4 ring-[#FAFAFA] ${cat.dot}`}
                />
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-medium text-[#18181B]">
                        {new Date(event.eventDate).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      <span className="font-mono text-[#52525B]">
                        ({event.durationMinutes || 120}m)
                      </span>
                      <span className={`rounded border px-2 py-0.5 font-medium ${cat.badge}`}>
                        {event.category || 'General'}
                      </span>
                      <span className="font-mono text-[#2563EB]">{countdown.label}</span>
                      {event.conflicts?.length > 0 && !event.isRegistered && (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                          <AlertTriangle className="h-3 w-3" />
                          Overlaps with {event.conflicts[0].title}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedEvent(event)}
                      className="group inline-flex items-center gap-1.5 text-left text-base font-semibold tracking-tight text-[#18181B] hover:text-[#2563EB]"
                    >
                      {event.title}
                      <ArrowUpRight className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#52525B]">
                      <span className="font-medium text-[#18181B]">{event.clubName}</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {event.venue}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Users className="h-3.5 w-3.5" />
                        {event.registeredCount}/{event.capacity}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedEvent(event)}
                      className="rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
                    >
                      Details
                    </button>

                    {renderActionButton({
                      event,
                      isFull,
                      isBusy,
                      onRegister: handleRegisterClick,
                      onJoinWaitlist: handleJoinWaitlist,
                      onLeaveWaitlist: handleLeaveWaitlist,
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-[#E4E4E7] rounded-lg border border-[#E4E4E7] bg-white">
          {filteredEvents.map((event) => {
            const isFull = event.remainingSeats <= 0;
            const fillPercent = Math.min(
              100,
              Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100)
            );
            const cat = getCategoryStyle(event.category);
            const countdown = formatCountdown(event.eventDate, event.durationMinutes);
            const isBusy = busyEventId === event.id;

            return (
              <div
                key={event.id}
                className="flex flex-col gap-5 p-6 transition-colors hover:bg-[#FAFAFA] lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`rounded border px-2 py-0.5 font-medium ${cat.badge}`}>
                      {event.category || 'General'}
                    </span>
                    <span className="font-medium text-[#18181B]">{event.clubName}</span>
                    <span className="text-[#A1A1AA]">·</span>
                    <span className="font-mono text-[#2563EB]">{countdown.label}</span>

                    {event.conflicts?.length > 0 && !event.isRegistered && (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                        <AlertTriangle className="h-3 w-3" />
                        Overlaps {event.conflicts[0].title}
                      </span>
                    )}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => setSelectedEvent(event)}
                      className="group inline-flex items-center gap-1.5 text-left"
                    >
                      <h2 className="text-lg font-semibold tracking-tight text-[#18181B] group-hover:text-[#2563EB]">
                        {event.title}
                      </h2>
                      <ArrowUpRight className="h-4 w-4 text-[#A1A1AA] opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>
                    <p className="mt-1 line-clamp-2 max-w-2xl text-sm text-[#52525B]">
                      {event.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs text-[#52525B]">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#A1A1AA]" />
                      <span>
                        {new Date(event.eventDate).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      <span className="font-mono text-[#A1A1AA]">
                        ({event.durationMinutes || 120}m)
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#A1A1AA]" />
                      <span>{event.venue}</span>
                    </span>
                  </div>
                </div>

                {/* Right Capacity + Actions */}
                <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center lg:w-80 lg:justify-end">
                  <div className="min-w-[140px]">
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={`font-medium ${
                          isFull
                            ? 'text-red-600'
                            : event.remainingSeats <= 10
                              ? 'text-amber-700'
                              : 'text-[#18181B]'
                        }`}
                      >
                        {isFull ? 'Full' : `${event.remainingSeats} left`}
                      </span>
                      <span className="font-mono text-[#52525B]">
                        {event.registeredCount}/{event.capacity}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E4E4E7]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isFull ? 'bg-red-600' : 'bg-[#0F172A]'
                        }`}
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                    {event.waitlistCount > 0 && (
                      <div className="mt-1 font-mono text-[11px] text-[#52525B]">
                        {event.waitlistCount} on waitlist
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedEvent(event)}
                      className="rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
                    >
                      Details
                    </button>

                    {renderActionButton({
                      event,
                      isFull,
                      isBusy,
                      onRegister: handleRegisterClick,
                      onJoinWaitlist: handleJoinWaitlist,
                      onLeaveWaitlist: handleLeaveWaitlist,
                    })}
                  </div>
                </div>
              </div>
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
        title="Schedule overlap detected"
        description={
          conflictPrompt
            ? `"${conflictPrompt.event?.title}" overlaps with your registered event "${conflictPrompt.conflicts[0]?.title}". Would you still like to reserve a seat?`
            : ''
        }
        confirmLabel="Reserve anyway"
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

function renderActionButton({
  event,
  isFull,
  isBusy,
  onRegister,
  onJoinWaitlist,
  onLeaveWaitlist,
}) {
  if (event.isRegistered) {
    return (
      <Link
        to="/tickets"
        className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        View Pass
      </Link>
    );
  }

  if (event.isWaitlisted) {
    return (
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onLeaveWaitlist(event.id)}
        className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60"
      >
        {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Clock className="h-3.5 w-3.5" />}
        Waitlist #{event.waitlistPosition}
      </button>
    );
  }

  if (isFull) {
    return (
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onJoinWaitlist(event.id)}
        className="inline-flex items-center gap-1.5 rounded-md bg-[#0F172A] px-3 py-2 text-xs font-medium text-white hover:bg-[#1E293B] disabled:opacity-60"
      >
        {isBusy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Hourglass className="h-3.5 w-3.5" />
        )}
        Join Waitlist
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={isBusy}
      onClick={() => onRegister(event)}
      className="inline-flex items-center gap-1.5 rounded-md bg-[#0F172A] px-3 py-2 text-xs font-medium text-white hover:bg-[#1E293B] disabled:opacity-60"
    >
      {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {isBusy ? 'Reserving...' : 'Reserve Seat'}
    </button>
  );
}
