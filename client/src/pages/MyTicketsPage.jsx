import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Calendar, Check, CheckCircle2, Clock, Copy, MapPin, Ticket, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function MyTicketsPage() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);
  const [error, setError] = useState('');

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/tickets/my');
      setTickets(data.tickets || []);
    } catch (err) {
      setError(err.message || 'Failed to load tickets');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  async function handleCopyToken(ticket) {
    try {
      await navigator.clipboard.writeText(ticket.qrToken);
      setCopiedId(ticket.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setError('Could not copy token to clipboard');
    }
  }

  async function handleCancel(ticket) {
    if (!window.confirm(`Cancel your registration for "${ticket.event.title}"?`)) return;
    try {
      await apiRequest(`/events/${ticket.eventId}/register`, { method: 'DELETE' });
      await loadTickets();
    } catch (err) {
      setError(err.message || 'Failed to cancel registration');
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">My Digital QR Passes</h1>
          <p className="mt-1 text-sm text-slate-500">
            Show your HMAC-signed QR ticket at the venue gate for instant verification.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          Browse More Events
        </Link>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">No passes yet</h3>
          <p className="mt-1 text-sm text-slate-500">
            Register for an upcoming event to receive your digital QR pass.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {tickets.map((ticket) => (
            <div
              key={ticket.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:flex-row"
            >
              {/* Left QR Side */}
              <div className="flex flex-col items-center justify-center border-b border-dashed border-slate-200 bg-slate-50 p-6 sm:w-56 sm:shrink-0 sm:border-b-0 sm:border-r">
                <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
                  <QRCodeSVG value={ticket.qrToken} size={148} level="M" includeMargin={false} />
                </div>
                <span className="mt-3 font-mono text-[11px] text-slate-500">
                  ID: {ticket.id.slice(0, 8).toUpperCase()}
                </span>
              </div>

              {/* Right Details Side */}
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {ticket.event.clubName}
                    </span>

                    {ticket.checkedIn ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Checked In
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                        <Clock className="h-3.5 w-3.5" />
                        Ready for Gate
                      </span>
                    )}
                  </div>

                  <h2 className="mt-2.5 text-lg font-bold text-slate-900">{ticket.event.title}</h2>

                  <div className="mt-3 space-y-1.5 text-sm text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-slate-400" />
                      <span>
                        {new Date(ticket.event.eventDate).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      <span>{ticket.event.venue}</span>
                    </div>
                  </div>

                  <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    <div>
                      <span className="font-semibold text-slate-800">{user?.name}</span>
                      {user?.rollNumber ? ` • ${user.rollNumber}` : ''}
                    </div>
                    {ticket.checkedIn && ticket.checkedInAt && (
                      <div className="mt-0.5 text-emerald-700">
                        Verified at {new Date(ticket.checkedInAt).toLocaleString()}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleCopyToken(ticket)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copiedId === ticket.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied QR Token
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Token JSON
                      </>
                    )}
                  </button>

                  {!ticket.checkedIn && (
                    <button
                      type="button"
                      onClick={() => handleCancel(ticket)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Cancel Pass
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
