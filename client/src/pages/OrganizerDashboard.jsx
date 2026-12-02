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

  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorToken, setInspectorToken] = useState('');
  const [inspectorResult, setInspectorResult] = useState(null);
  const [inspecting, setInspecting] = useState(false);

  const loadDashboard = useCallback(
    async ({ silent = false } = {}) => {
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
    },
    [toast]
  );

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
        title: 'Gate check-in verified',
        message: `${data.studentName || 'Student'} checked into ${data.eventTitle || 'event'}`,
      });
      void loadDashboard({ silent: true });
    },
    onScanLogged: () => void loadDashboard({ silent: true }),
    onWaitlistPromoted: (data) => {
      toast({
        type: 'info',
        title: 'Waitlist seat assigned',
        message: `${data.promotedStudentName} was confirmed for "${data.eventTitle}"`,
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
      toast({ type: 'success', title: 'Event updated', message: `"${payload.title}" saved.` });
    } else {
      await apiRequest('/events', {
        method: 'POST',
        body: payload,
      });
      toast({ type: 'success', title: 'Event published', message: `"${payload.title}" is live.` });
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
        title: 'Event deleted',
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
      toast({ type: 'error', title: 'Verification failed', message: err.message });
    } finally {
      setInspecting(false);
    }
  }

  const checkInRate =
    summary.totalRegistered > 0
      ? Math.round((summary.totalCheckedIn / summary.totalRegistered) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <TopProgressBar active={refreshing} />

      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 border-b border-[#E4E4E7] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#52525B]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                sseStatus === 'live' ? 'bg-[#2563EB]' : 'bg-amber-500'
              }`}
            />
            <span>{sseStatus === 'live' ? 'Live updates active' : 'Reconnecting...'}</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl">
            Organizer Console
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Publish events, monitor registrations and waitlists, export attendee sheets, and scan
            passes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setInspectorOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3.5 py-2 text-sm font-medium text-[#18181B] hover:bg-[#F4F4F5]"
          >
            <ShieldCheck className="h-4 w-4 text-[#52525B]" />
            Pass Checker
          </button>

          <Link
            to="/scanner"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3.5 py-2 text-sm font-medium text-[#18181B] hover:bg-[#F4F4F5]"
          >
            <QrCode className="h-4 w-4 text-[#52525B]" />
            Gate Scanner
          </Link>

          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0F172A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E293B]"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      {loading ? (
        <div className="mb-8">
          <StatsSkeleton />
        </div>
      ) : (
        <div className="mb-8 grid grid-cols-2 divide-y divide-[#E4E4E7] rounded-lg border border-[#E4E4E7] bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          <div className="p-6">
            <div className="text-xs font-medium text-[#52525B]">Active Events</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-[#18181B]">
              <AnimatedNumber value={summary.totalEvents} />
            </div>
            <div className="mt-1 font-mono text-xs text-[#52525B]">
              {summary.totalWaitlist} waitlisted
            </div>
          </div>

          <div className="p-6">
            <div className="text-xs font-medium text-[#52525B]">Seats Reserved</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-[#2563EB]">
              <AnimatedNumber value={summary.totalRegistered} />
              <span className="text-base font-normal text-[#A1A1AA]">
                {' '}
                / {summary.totalCapacity}
              </span>
            </div>
            <div className="mt-1 text-xs text-[#52525B]">
              {summary.totalCapacity > 0
                ? `${Math.round((summary.totalRegistered / summary.totalCapacity) * 100)}% capacity filled`
                : 'No capacity yet'}
            </div>
          </div>

          <div className="p-6">
            <div className="text-xs font-medium text-[#52525B]">Gate Check-Ins</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700">
              <AnimatedNumber value={summary.totalCheckedIn} />
            </div>
            <div className="mt-1 text-xs text-[#52525B]">Verified venue entries</div>
          </div>

          <div className="p-6">
            <div className="text-xs font-medium text-[#52525B]">Attendance Rate</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-[#18181B]">
              <AnimatedNumber value={checkInRate} suffix="%" />
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E4E4E7]">
              <div
                className="h-full rounded-full bg-[#0F172A] transition-all duration-300"
                style={{ width: `${checkInRate}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Split Analytics & Activity */}
      {!loading && analytics && events.length > 0 && (
        <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-lg border border-[#E4E4E7] bg-white p-6 lg:col-span-7">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] pb-4">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[#18181B]">
                  <BarChart3 className="h-4 w-4 text-[#52525B]" />
                  Capacity vs. Check-Ins
                </h2>
                <p className="mt-0.5 text-xs text-[#52525B]">
                  Seat fill rate and gate arrivals per event
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-[#52525B]">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-[#0F172A]" />
                  Reserved
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-emerald-600" />
                  Checked in
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {(analytics.perEvent || []).map((evt) => {
                const regPct = Math.min(
                  100,
                  Math.round((evt.registeredCount / Math.max(1, evt.capacity)) * 100)
                );
                const checkPct = Math.min(
                  100,
                  Math.round((evt.checkedInCount / Math.max(1, evt.capacity)) * 100)
                );
                return (
                  <div key={evt.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-medium text-[#18181B]">{evt.title}</span>
                      <span className="ml-2 shrink-0 font-mono text-[#52525B]">
                        {evt.checkedInCount} in · {evt.registeredCount}/{evt.capacity}
                        {evt.waitlistCount > 0 ? ` (+${evt.waitlistCount} WL)` : ''}
                      </span>
                    </div>
                    <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-[#0F172A] transition-all duration-300"
                        style={{ width: `${regPct}%` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-emerald-600 transition-all duration-300"
                        style={{ width: `${checkPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-[#E4E4E7] bg-white p-6 lg:col-span-5">
            <div className="mb-4 flex items-center justify-between border-b border-[#E4E4E7] pb-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[#18181B]">
                <Activity className="h-4 w-4 text-[#52525B]" />
                Recent Gate Activity
              </h2>
              <span className="font-mono text-xs text-[#52525B]">
                {(analytics.recentScans || []).length} scans
              </span>
            </div>

            <div className="mb-4 grid grid-cols-4 divide-x divide-[#E4E4E7] rounded-md border border-[#E4E4E7] bg-[#FAFAFA] text-center">
              {[
                { key: 'VALID', label: 'Valid', cls: 'text-emerald-700' },
                { key: 'ALREADY_CHECKED_IN', label: 'Repeat', cls: 'text-amber-700' },
                { key: 'WRONG_EVENT', label: 'Wrong', cls: 'text-[#52525B]' },
                { key: 'INVALID', label: 'Invalid', cls: 'text-red-600' },
              ].map((b) => (
                <div key={b.key} className="py-2">
                  <div className={`font-mono text-base font-semibold ${b.cls}`}>
                    {analytics.scanBreakdown?.[b.key] || 0}
                  </div>
                  <div className="text-[10px] font-medium uppercase text-[#52525B]">{b.label}</div>
                </div>
              ))}
            </div>

            <div className="max-h-44 divide-y divide-[#E4E4E7] overflow-y-auto">
              {(analytics.recentScans || []).length === 0 ? (
                <div className="py-8 text-center text-xs text-[#52525B]">
                  No gate check-ins recorded yet.
                </div>
              ) : (
                analytics.recentScans.map((scan) => (
                  <div
                    key={scan.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[#18181B]">
                        {scan.studentName || scan.reason || 'Scan attempt'}
                      </div>
                      <div className="truncate text-[11px] text-[#52525B]">{scan.eventTitle}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase ${
                        scan.status === 'VALID'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : scan.status === 'ALREADY_CHECKED_IN'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-red-200 bg-red-50 text-red-700'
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

      {/* Events Directory */}
      {loading ? (
        <EventCardSkeleton count={3} />
      ) : events.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#E4E4E7] bg-white py-16 text-center">
          <Calendar className="mx-auto h-8 w-8 text-[#A1A1AA]" />
          <h3 className="mt-3 text-sm font-semibold text-[#18181B]">No events created yet</h3>
          <p className="mt-1 text-xs text-[#52525B]">
            Create your first campus event to start accepting registrations.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setModalOpen(true);
            }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#0F172A] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E293B]"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Event
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#E4E4E7] rounded-lg border border-[#E4E4E7] bg-white">
          {events.map((event) => {
            const pct = Math.min(
              100,
              Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100)
            );
            const cat = getCategoryStyle(event.category);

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
                    <span className="inline-flex items-center gap-1 font-mono text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {event.checkedInCount || 0} checked in
                    </span>
                    {event.waitlistCount > 0 && (
                      <>
                        <span className="text-[#A1A1AA]">·</span>
                        <span className="inline-flex items-center gap-1 font-mono text-amber-700">
                          <Hourglass className="h-3.5 w-3.5" />
                          {event.waitlistCount} waitlisted
                        </span>
                      </>
                    )}
                  </div>

                  <h2 className="text-lg font-semibold tracking-tight text-[#18181B]">
                    {event.title}
                  </h2>
                  <p className="max-w-2xl text-sm text-[#52525B]">{event.description}</p>

                  <div className="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-xs text-[#52525B]">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#A1A1AA]" />
                      {new Date(event.eventDate).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}{' '}
                      <span className="font-mono text-[#A1A1AA]">
                        ({event.durationMinutes || 120}m)
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#A1A1AA]" />
                      {event.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono font-medium text-[#18181B]">
                      <Users className="h-3.5 w-3.5 text-[#52525B]" />
                      {event.registeredCount}/{event.capacity} ({pct}%)
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAttendeesEvent(event)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E293B]"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Attendees
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadEventCsv(event.id, event.title)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
                    title="Export CSV"
                  >
                    <Download className="h-3.5 w-3.5 text-[#52525B]" />
                    CSV
                  </button>

                  <Link
                    to={`/scanner?eventId=${event.id}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#2563EB] hover:bg-[#F4F4F5]"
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
                    className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-[#52525B]" />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(event)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-red-600 hover:border-red-200 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pass Verification Checker Modal */}
      {inspectorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-xl rounded-lg border border-[#E4E4E7] bg-white p-6 animate-fadeIn">
            <div className="mb-4 flex items-start justify-between border-b border-[#E4E4E7] pb-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-[#18181B]">
                  Pass Verification Check
                </h2>
                <p className="mt-0.5 text-xs text-[#52525B]">
                  Check whether a pass code is genuine without marking the attendee as checked in.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectorOpen(false)}
                className="rounded-md p-1 text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              rows={4}
              value={inspectorToken}
              onChange={(e) => setInspectorToken(e.target.value)}
              placeholder="Paste a student pass code here to verify its authenticity..."
              className="w-full rounded-md border border-[#E4E4E7] bg-[#FAFAFA] p-3 font-mono text-xs text-[#18181B] focus:border-[#0F172A] focus:outline-none"
            />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={inspecting || !inspectorToken.trim()}
                onClick={() => runInspector(inspectorToken)}
                className="rounded-md bg-[#0F172A] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E293B] disabled:opacity-50"
              >
                {inspecting ? 'Checking...' : 'Verify Pass'}
              </button>
              <button
                type="button"
                disabled={!inspectorToken.trim()}
                onClick={() => {
                  try {
                    const parsed = JSON.parse(inspectorToken);
                    parsed.userId = 'tampered-user-id';
                    const tampered = JSON.stringify(parsed);
                    setInspectorToken(tampered);
                    void runInspector(tampered);
                  } catch {
                    toast({
                      type: 'warning',
                      title: 'Paste a valid pass code first',
                      message: 'Load a student pass code, then click Test Altered Pass.',
                    });
                  }
                }}
                className="rounded-md border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-red-600 hover:border-red-200 hover:bg-red-50 disabled:opacity-50"
              >
                Test Altered Pass
              </button>
            </div>

            {inspectorResult && (
              <div
                className={`mt-4 rounded-md border p-4 text-xs ${
                  inspectorResult.valid
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                <div className="font-mono font-semibold uppercase">{inspectorResult.reason}</div>
                <p className="mt-1">{inspectorResult.message}</p>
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
        title="Delete this event?"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.title}"? All registrations, passes, and waitlist entries for this event will be permanently removed.`
            : ''
        }
        confirmLabel="Delete event"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteEvent}
      />
    </div>
  );
}
