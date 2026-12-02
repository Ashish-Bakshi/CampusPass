import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Hourglass,
  Search,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, downloadEventCsv } from '../api/client';

export function AttendeesModal({ event, onClose }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('attendees');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!event) return;
    let active = true;

    async function fetchAttendees() {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (statusFilter !== 'all') params.set('status', statusFilter);
        const res = await apiRequest(`/events/${event.id}/attendees?${params.toString()}`);
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load attendees');
      } finally {
        if (active) setLoading(false);
      }
    }

    const timer = setTimeout(fetchAttendees, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [event, search, statusFilter]);

  if (!event) return null;

  async function handleExport() {
    setExporting(true);
    try {
      await downloadEventCsv(event.id, event.title);
    } catch (err) {
      setError(err.message || 'Failed to download CSV');
    } finally {
      setExporting(false);
    }
  }

  const stats = data?.stats;
  const attendees = data?.attendees || [];
  const waitlist = data?.waitlist || [];
  const scanLogs = data?.scanLogs || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl animate-popIn dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{event.title}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {event.clubName} &bull; {event.venue}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-6">
          {stats && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Registered
                </div>
                <div className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {stats.registeredCount} / {stats.capacity}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Remaining
                </div>
                <div className="mt-1 text-lg font-bold text-indigo-600 dark:text-indigo-400">
                  {stats.remainingSeats}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/40">
                <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  Checked In
                </div>
                <div className="mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-300">
                  {stats.checkedInCount}
                </div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/60 dark:bg-amber-950/40">
                <div className="text-xs font-medium text-amber-700 dark:text-amber-300">
                  Pending
                </div>
                <div className="mt-1 text-lg font-bold text-amber-700 dark:text-amber-300">
                  {stats.pendingCount}
                </div>
              </div>
              <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 dark:border-violet-900/60 dark:bg-violet-950/40">
                <div className="text-xs font-medium text-violet-700 dark:text-violet-300">
                  Waitlist
                </div>
                <div className="mt-1 text-lg font-bold text-violet-700 dark:text-violet-300">
                  {stats.waitlistCount || 0}
                </div>
              </div>
            </div>
          )}

          {/* Modal Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div className="flex gap-1.5">
              {[
                { id: 'attendees', label: `Attendees (${attendees.length})`, icon: Users },
                { id: 'waitlist', label: `FIFO Waitlist (${waitlist.length})`, icon: Hourglass },
                { id: 'logs', label: `Gate Audit Log (${scanLogs.length})`, icon: ShieldAlert },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      tab === t.id
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              {exporting ? 'Exporting...' : 'Export CSV'}
            </button>
          </div>

          {tab === 'attendees' && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by student name, roll number, or email..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="all">All Statuses</option>
                <option value="checked_in">Checked In</option>
                <option value="pending">Not Checked In</option>
              </select>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </div>
          )}

          {loading ? (
            <div className="space-y-2.5 py-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="skeleton-shimmer h-12 w-full rounded-xl bg-slate-100 dark:bg-slate-800"
                />
              ))}
            </div>
          ) : tab === 'attendees' ? (
            attendees.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center dark:border-slate-700">
                <Users className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-400">
                  No matching registrations found
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Roll Number</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Gate Status</th>
                      <th className="px-4 py-3">Registered At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
                    {attendees.map((row) => (
                      <tr
                        key={row.registrationId}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                          {row.name}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {row.rollNumber || '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {row.email}
                        </td>
                        <td className="px-4 py-3">
                          {row.checkedIn ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Checked In
                              {row.checkedInAt &&
                                ` (${new Date(row.checkedInAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })})`}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
                              <Clock className="h-3.5 w-3.5" />
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                          {new Date(row.registeredAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : tab === 'waitlist' ? (
            waitlist.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center dark:border-slate-700">
                <Hourglass className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-400">
                  No students currently in the waitlist queue
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Queue #</th>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Roll Number</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Joined At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
                    {waitlist.map((w) => (
                      <tr key={w.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="px-4 py-3">
                          <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-violet-100 px-2 font-mono text-xs font-bold text-violet-700 dark:bg-violet-950/70 dark:text-violet-300">
                            #{w.position}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                          {w.name}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {w.rollNumber || '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{w.email}</td>
                        <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                          {new Date(w.joinedAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : scanLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center dark:border-slate-700">
              <ShieldAlert className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-400">
                No gate scans logged for this event yet
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {scanLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        log.status === 'VALID'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : log.status === 'ALREADY_CHECKED_IN'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                            : 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300'
                      }`}
                    >
                      {log.status}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {log.studentName
                        ? `${log.studentName} (${log.studentRoll || '—'})`
                        : log.reason || 'Unverified payload'}
                    </span>
                  </div>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
