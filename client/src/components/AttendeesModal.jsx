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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-lg border border-[#E4E4E7] bg-white animate-fadeIn">
        <div className="flex items-start justify-between border-b border-[#E4E4E7] px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#18181B]">{event.title}</h2>
            <p className="text-xs text-[#52525B]">
              {event.clubName} · {event.venue}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto p-6">
          {stats && (
            <div className="grid grid-cols-2 divide-y divide-[#E4E4E7] rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
              <div className="p-3.5">
                <div className="text-xs text-[#52525B]">Registered</div>
                <div className="mt-1 font-mono text-lg font-semibold text-[#18181B]">
                  {stats.registeredCount}/{stats.capacity}
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-xs text-[#52525B]">Remaining</div>
                <div className="mt-1 font-mono text-lg font-semibold text-[#2563EB]">
                  {stats.remainingSeats}
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-xs text-[#52525B]">Checked In</div>
                <div className="mt-1 font-mono text-lg font-semibold text-emerald-700">
                  {stats.checkedInCount}
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-xs text-[#52525B]">Pending</div>
                <div className="mt-1 font-mono text-lg font-semibold text-amber-700">
                  {stats.pendingCount}
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-xs text-[#52525B]">Waitlist</div>
                <div className="mt-1 font-mono text-lg font-semibold text-[#18181B]">
                  {stats.waitlistCount || 0}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] pb-3">
            <div className="flex gap-1.5">
              {[
                { id: 'attendees', label: `Attendees (${attendees.length})`, icon: Users },
                { id: 'waitlist', label: `Waitlist (${waitlist.length})`, icon: Hourglass },
                { id: 'logs', label: `Check-In History (${scanLogs.length})`, icon: ShieldAlert },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      tab === t.id
                        ? 'bg-[#0F172A] text-white'
                        : 'border border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]'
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
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5 text-[#52525B]" />
              {exporting ? 'Exporting...' : 'Export CSV'}
            </button>
          </div>

          {tab === 'attendees' && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#A1A1AA]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by student name, roll number, or email..."
                  className="w-full rounded-md border border-[#E4E4E7] bg-white py-2 pl-9 pr-3 text-sm text-[#18181B] focus:border-[#0F172A] focus:outline-none"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#18181B] focus:border-[#0F172A] focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="checked_in">Checked In</option>
                <option value="pending">Not Checked In</option>
              </select>
            </div>
          )}

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="space-y-2 py-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton-shimmer h-10 w-full rounded-md" />
              ))}
            </div>
          ) : tab === 'attendees' ? (
            attendees.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#E4E4E7] py-12 text-center">
                <Users className="mx-auto h-7 w-7 text-[#A1A1AA]" />
                <p className="mt-2 text-sm font-medium text-[#52525B]">
                  No matching registrations found
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-[#E4E4E7]">
                <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-sm">
                  <thead className="bg-[#FAFAFA] text-xs font-medium text-[#52525B]">
                    <tr>
                      <th className="px-4 py-2.5">Student</th>
                      <th className="px-4 py-2.5">Roll Number</th>
                      <th className="px-4 py-2.5">Email</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7] bg-white">
                    {attendees.map((row) => (
                      <tr key={row.registrationId} className="hover:bg-[#FAFAFA]">
                        <td className="px-4 py-2.5 font-medium text-[#18181B]">{row.name}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-[#52525B]">
                          {row.rollNumber || '—'}
                        </td>
                        <td className="px-4 py-2.5 text-[#52525B]">{row.email}</td>
                        <td className="px-4 py-2.5">
                          {row.checkedIn ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              Checked in
                              {row.checkedInAt &&
                                ` (${new Date(row.checkedInAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })})`}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 text-xs font-medium text-[#52525B]">
                              <Clock className="h-3 w-3" />
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-[#52525B]">
                          {new Date(row.registeredAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : tab === 'waitlist' ? (
            waitlist.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#E4E4E7] py-12 text-center">
                <Hourglass className="mx-auto h-7 w-7 text-[#A1A1AA]" />
                <p className="mt-2 text-sm font-medium text-[#52525B]">
                  No students currently on the waitlist
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-[#E4E4E7]">
                <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-sm">
                  <thead className="bg-[#FAFAFA] text-xs font-medium text-[#52525B]">
                    <tr>
                      <th className="px-4 py-2.5">Position</th>
                      <th className="px-4 py-2.5">Student</th>
                      <th className="px-4 py-2.5">Roll Number</th>
                      <th className="px-4 py-2.5">Email</th>
                      <th className="px-4 py-2.5">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7] bg-white">
                    {waitlist.map((w) => (
                      <tr key={w.id} className="hover:bg-[#FAFAFA]">
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#2563EB]">
                          #{w.position}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#18181B]">{w.name}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-[#52525B]">
                          {w.rollNumber || '—'}
                        </td>
                        <td className="px-4 py-2.5 text-[#52525B]">{w.email}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-[#52525B]">
                          {new Date(w.joinedAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : scanLogs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#E4E4E7] py-12 text-center">
              <ShieldAlert className="mx-auto h-7 w-7 text-[#A1A1AA]" />
              <p className="mt-2 text-sm font-medium text-[#52525B]">
                No gate check-ins recorded for this event yet
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E4E4E7] rounded-lg border border-[#E4E4E7]">
              {scanLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        log.status === 'VALID'
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                          : log.status === 'ALREADY_CHECKED_IN'
                            ? 'border border-amber-200 bg-amber-50 text-amber-800'
                            : 'border border-red-200 bg-red-50 text-red-700'
                      }`}
                    >
                      {log.status}
                    </span>
                    <span className="font-medium text-[#18181B]">
                      {log.studentName
                        ? `${log.studentName} (${log.studentRoll || '—'})`
                        : log.reason || 'Unverified pass'}
                    </span>
                  </div>
                  <span className="font-mono text-[#52525B]">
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
