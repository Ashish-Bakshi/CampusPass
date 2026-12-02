import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  Hourglass,
  MapPin,
  Plus,
  QrCode,
  Radio,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, downloadEventCsv } from '../api/client';
import { useToast } from '../context/ToastContext';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import { EventModal } from '../components/EventModal';
import { AttendeesModal } from '../components/AttendeesModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { EventCardSkeleton, StatsSkeleton, TopProgressBar } from '../components/BrandLoader';
import { getCategoryStyle } from '../utils/eventUtils';

export function OrganizerDashboard() {
  const { toast } = useToast();
  const [events, setEvents] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [attendeesEvent, setAttendeesEvent] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Interactive HMAC Security Lab Inspector state
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorToken, setInspectorToken] = useState('');
  const [inspectorResult, setInspectorResult] = useState(null);
  const [inspecting, setInspecting] = useState(false);

  const loadDashboard = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const [eventsRes, analyticsRes] = await Promise.all([
        apiRequest('/events?mine=true'),
        apiRequest('/events/analytics/overview'),
      ]);
      setEvents(eventsRes.events || []);
      setAnalytics(analyticsRes);
    } catch (err) {
      toast({
        type: 'error',
        title: 'Failed to load organizer console',
        message: err.message || 'Please check your connection.',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const { status: sseStatus } = useRealtimeEvents({
    onEventCreated: () => void loadDashboard({ silent: true }),
    onEventUpdated: () => void loadDashboard({ silent: true }),
    onEventDeleted: () => void loadDashboard({ silent: true }),
    onTicketCheckedIn: (data) => {
      toast({
        type: 'success',
        title: 'Gate Check-In Verified',
        message: `${data.studentName || 'Student'} checked into ${data.eventTitle || 'event'}`,
      });
      void loadDashboard({ silent: true });
    },
    onScanLogged: () => void loadDashboard({ silent: true }),
    onWaitlistPromoted: (data) => {
      toast({
        type: 'info',
        title: 'Waitlist Auto-Promotion',
        message: `${data.promotedStudentName} was promoted into "${data.eventTitle}"`,
      });
      void loadDashboard({ silent: true });
    },
  });

  const summary = useMemo(() => {
    return events.reduce(
      (acc, e) => {
        acc.totalEvents += 1;
        acc.totalCapacity += e.capacity;
        acc.totalRegistered += e.registeredCount;
        acc.totalCheckedIn += e.checkedInCount || 0;
        acc.totalWaitlist += e.waitlistCount || 0;
        return acc;
      },
      {
        totalEvents: 0,
        totalCapacity: 0,
        totalRegistered: 0,
        totalCheckedIn: 0,
        totalWaitlist: 0,
      }
    );
  }, [events]);

  async function handleSaveEvent(payload) {
    if (editingEvent) {
      await apiRequest(`/events/${editingEvent.id}`, {
        method: 'PUT',
        body: payload,
      });
      toast({ type: 'success', title: 'Event Updated', message: `"${payload.title}" saved.` });
    } else {
      await apiRequest('/events', {
        method: 'POST',
        body: payload,
      });
      toast({ type: 'success', title: 'Event Created', message: `"${payload.title}" is now live.` });
    }
    await loadDashboard({ silent: true });
  }

  async function confirmDeleteEvent() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/events/${deleteTarget.id}`, { method: 'DELETE' });
      toast({
        type: 'info',
        title: 'Event Deleted',
        message: `"${deleteTarget.title}" was removed.`,
      });
      setDeleteTarget(null);
      await loadDashboard({ silent: true });
    } catch (err) {
      toast({
        type: 'error',
        title: 'Failed to delete event',
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  }

  async function runInspector(tokenText) {
    setInspecting(true);
    try {
      const res = await apiRequest('/tickets/inspect', {
        method: 'POST',
        body: { token: tokenText },
      });
      setInspectorResult(res);
    } catch (err) {
      toast({ type: 'error', title: 'Inspector failed', message: err.message });
    } finally {
      setInspecting(false);
    }
  }

  const checkInRate =
    summary.totalRegistered > 0
      ? Math.round((summary.totalCheckedIn / summary.totalRegistered) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <TopProgressBar active={refreshing} />

      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
              Organizer Command Center
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Radio
                className={`h-3 w-3 ${
                  sseStatus === 'live' ? 'animate-pulse text-emerald-500' : 'text-amber-500'
                }`}
              />
              {sseStatus === 'live' ? 'Live Telemetry' : 'Reconnecting'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track live occupancy, FIFO waitlists, cryptographic scan audits, and gate throughput.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setInspectorOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            HMAC Lab
          </button>

          <Link
            to="/scanner"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <QrCode className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Gate Scanner
          </Link>

          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 hover:brightness-110"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      {loading ? (
        <div className="mb-8">
          <StatsSkeleton />
        </div>
      ) : (
        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm animate-fadeSlideUp dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Active Events
            </div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
              <AnimatedNumber value={summary.totalEvents} />
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {summary.totalWaitlist} total waitlisted
            </div>
          </div>

          <div
            style={{ animationDelay: '60ms' }}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm animate-fadeSlideUp dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Seats Reserved
            </div>
            <div className="mt-2 text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
              <AnimatedNumber value={summary.totalRegistered} />
              <span className="text-lg font-medium text-slate-400"> / {summary.totalCapacity}</span>
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {summary.totalCapacity > 0
                ? `${Math.round((summary.totalRegistered / summary.totalCapacity) * 100)}% capacity utilized`
                : 'No capacity yet'}
            </div>
          </div>

          <div
            style={{ animationDelay: '120ms' }}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm animate-fadeSlideUp dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Gate Check-Ins
            </div>
            <div className="mt-2 text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
              <AnimatedNumber value={summary.totalCheckedIn} />
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Real-time verified entries
            </div>
          </div>

          <div
            style={{ animationDelay: '180ms' }}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm animate-fadeSlideUp dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Check-In Rate
            </div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
              <AnimatedNumber value={checkInRate} suffix="%" />
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${checkInRate}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Analytics + Live Scan Telemetry Row */}
      {!loading && analytics && events.length > 0 && (
        <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Occupancy & Check-in Breakdown Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                  <BarChart3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Capacity vs. Check-Ins by Event
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Live comparison of seat fill rate and verified gate arrivals
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" />
                  Registered
                </span>
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                  Checked In
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {(analytics.perEvent || []).map((evt) => {
                const regPct = Math.min(100, Math.round((evt.registeredCount / Math.max(1, evt.capacity)) * 100));
                const checkPct = Math.min(100, Math.round((evt.checkedInCount / Math.max(1, evt.capacity)) * 100));
                return (
                  <div key={evt.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                        {evt.title}
                      </span>
                      <span className="ml-2 shrink-0 font-mono text-slate-500 dark:text-slate-400">
                        {evt.checkedInCount} in &bull; {evt.registeredCount}/{evt.capacity}
                        {evt.waitlistCount > 0 ? ` (+${evt.waitlistCount} WL)` : ''}
                      </span>
                    </div>
                    <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-indigo-500/85 transition-all duration-500"
                        style={{ width: `${regPct}%` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${checkPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Security & Gate Scan Feed */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Activity className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Gate Scan Audit Stream
            </h2>

            <div className="mt-3 grid grid-cols-4 gap-2 text-center">
              {[
                {
                  key: 'VALID',
                  label: 'Valid',
                  cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
                },
                {
                  key: 'ALREADY_CHECKED_IN',
                  label: 'Repeat',
                  cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
                },
                {
                  key: 'WRONG_EVENT',
                  label: 'Wrong',
                  cls: 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
                },
                {
                  key: 'INVALID',
                  label: 'Tamper',
                  cls: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300',
                },
              ].map((b) => (
                <div key={b.key} className={`rounded-xl p-2 ${b.cls}`}>
                  <div className="text-lg font-extrabold">
                    {analytics.scanBreakdown?.[b.key] || 0}
                  </div>
                  <div className="text-[10px] font-bold uppercase">{b.label}</div>
                </div>
              ))}
            </div>

            <div className="mt-4 max-h-44 space-y-2 overflow-y-auto pr-1">
              {(analytics.recentScans || []).length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400 dark:border-slate-800">
                  No gate scans yet. Scan a pass in Gate Scanner to watch live telemetry here.
                </div>
              ) : (
                analytics.recentScans.map((scan) => (
                  <div
                    key={scan.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-800 dark:text-slate-200">
                        {scan.studentName || scan.reason || 'Scan Attempt'}
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {scan.eventTitle}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                        scan.status === 'VALID'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : scan.status === 'ALREADY_CHECKED_IN'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                            : 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300'
                      }`}
                    >
                      {scan.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Events List */}
      {loading ? (
        <EventCardSkeleton count={3} />
      ) : events.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <Calendar className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            No events created yet
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create your first campus event to start accepting student registrations.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setModalOpen(true);
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {events.map((event, idx) => {
            const pct = Math.min(
              100,
              Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100)
            );
            const cat = getCategoryStyle(event.category);

            return (
              <div
                key={event.id}
                style={{ animationDelay: `${idx * 50}ms` }}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md animate-fadeSlideUp dark:border-slate-800 dark:bg-slate-900"
              >
                <div className={`h-1 w-full bg-gradient-to-r ${cat.accent}`} />
                <div className="flex flex-col gap-4 p-6 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cat.badge}`}>
                        {event.category || 'General'}
                      </span>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {event.clubName}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {event.checkedInCount || 0} checked in
                      </span>
                      {event.waitlistCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                          <Hourglass className="h-3.5 w-3.5" />
                          {event.waitlistCount} waitlisted
                        </span>
                      )}
                    </div>

                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      {event.title}
                    </h2>
                    <p className="max-w-3xl text-sm text-slate-600 dark:text-slate-300">
                      {event.description}
                    </p>

                    <div className="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        {new Date(event.eventDate).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}{' '}
                        ({event.durationMinutes || 120}m)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-slate-400" />
                        {event.venue}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                        <Users className="h-4 w-4 text-indigo-500" />
                        {event.registeredCount} / {event.capacity} seats ({pct}%)
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAttendeesEvent(event)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700"
                    >
                      <Users className="h-3.5 w-3.5" />
                      Attendees &amp; Logs
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadEventCsv(event.id, event.title)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      title="Export CSV"
                    >
                      <Download className="h-3.5 w-3.5" />
                      CSV
                    </button>

                    <Link
                      to={`/scanner?eventId=${event.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Scan Gate
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingEvent(event);
                        setModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(event)}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* HMAC-SHA256 Cryptographic Inspector Modal */}
      {inspectorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl animate-popIn dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    HMAC-SHA256 Token Inspector
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Read-only cryptographic check using crypto.timingSafeEqual (does not check in)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectorOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <textarea
              rows={4}
              value={inspectorToken}
              onChange={(e) => setInspectorToken(e.target.value)}
              placeholder='Paste a student QR token JSON here to inspect its HMAC-SHA256 signature...'
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={inspecting || !inspectorToken.trim()}
                onClick={() => runInspector(inspectorToken)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {inspecting ? 'Verifying...' : 'Verify Signature'}
              </button>
              <button
                type="button"
                disabled={!inspectorToken.trim()}
                onClick={() => {
                  try {
                    const parsed = JSON.parse(inspectorToken);
                    parsed.userId = 'tampered-attacker-id';
                    const tampered = JSON.stringify(parsed);
                    setInspectorToken(tampered);
                    void runInspector(tampered);
                  } catch {
                    toast({
                      type: 'warning',
                      title: 'Paste valid JSON first',
                      message: 'Load a valid token JSON, then click Tamper to test rejection.',
                    });
                  }
                }}
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                Simulate Tamper Attack
              </button>
            </div>

            {inspectorResult && (
              <div
                className={`mt-4 rounded-xl border p-4 text-xs ${
                  inspectorResult.valid
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : 'border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200'
                }`}
              >
                <div className="font-bold uppercase tracking-wider">{inspectorResult.reason}</div>
                <p className="mt-1">{inspectorResult.message}</p>
                {inspectorResult.expectedSignaturePreview && (
                  <div className="mt-2 break-all font-mono text-[11px] opacity-80">
                    Expected HMAC: {inspectorResult.expectedSignaturePreview}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <EventModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveEvent}
        initialEvent={editingEvent}
      />

      <AttendeesModal event={attendeesEvent} onClose={() => setAttendeesEvent(null)} />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        variant="danger"
        title="Delete Event?"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.title}"? All registrations, QR passes, waitlist entries, and scan logs for this event will be permanently removed.`
            : ''
        }
        confirmLabel="Delete Event"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteEvent}
      />
    </div>
  );
}
