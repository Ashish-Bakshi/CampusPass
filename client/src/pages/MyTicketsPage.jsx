import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Hourglass,
  MapPin,
  Maximize2,
  Radio,
  ShieldCheck,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import { TicketSkeleton, TopProgressBar } from '../components/BrandLoader';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { getCategoryStyle } from '../utils/eventUtils';

export function MyTicketsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [tickets, setTickets] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [brightTicket, setBrightTicket] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadTickets = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const data = await apiRequest('/tickets/my');
      setTickets(data.tickets || []);
      setWaitlist(data.waitlist || []);
    } catch (err) {
      toast({
        type: 'error',
        title: 'Failed to load passes',
        message: err.message || 'Please try again.',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const { status: sseStatus } = useRealtimeEvents({
    onTicketCheckedIn: () => void loadTickets({ silent: true }),
    onEventUpdated: () => void loadTickets({ silent: true }),
    onWaitlistPromoted: (data) => {
      if (data.promotedUserId === user?.id) {
        toast({
          type: 'success',
          title: 'Promoted from Waitlist!',
          message: `You now have a confirmed QR pass for "${data.eventTitle}".`,
          duration: 6000,
        });
      }
      void loadTickets({ silent: true });
    },
  });

  async function handleCopyToken(ticket) {
    try {
      await navigator.clipboard.writeText(ticket.qrToken);
      setCopiedId(ticket.id);
      toast({
        type: 'success',
        title: 'QR Token Copied',
        message: 'Ready to paste into the Gate Scanner.',
      });
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast({
        type: 'error',
        title: 'Clipboard blocked',
        message: 'Could not copy token to clipboard.',
      });
    }
  }

  function handleDownloadPng(ticket) {
    const svgEl = document.getElementById(`qr-svg-${ticket.id}`);
    if (!svgEl) return;

    const svgData = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 820;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#4f46e5';
      ctx.fillRect(0, 0, canvas.width, 130);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px Inter, sans-serif';
      ctx.fillText('CampusPass Digital Ticket', 36, 58);
      ctx.font = '18px Inter, sans-serif';
      ctx.fillStyle = '#e0e7ff';
      ctx.fillText(ticket.event.clubName, 36, 94);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px Inter, sans-serif';
      ctx.fillText(ticket.event.title.slice(0, 40), 36, 185);

      ctx.fillStyle = '#475569';
      ctx.font = '18px Inter, sans-serif';
      ctx.fillText(`Venue: ${ticket.event.venue}`, 36, 224);
      ctx.fillText(
        `Date: ${new Date(ticket.event.eventDate).toLocaleString(undefined, {
          dateStyle: 'medium',
          timeStyle: 'short',
        })}`,
        36,
        256
      );
      ctx.fillText(
        `Holder: ${user?.name || ''}${user?.rollNumber ? ` (${user.rollNumber})` : ''}`,
        36,
        288
      );

      ctx.drawImage(img, 145, 330, 350, 350);

      ctx.fillStyle = '#64748b';
      ctx.font = '15px monospace';
      ctx.fillText(`PASS ID: ${ticket.id.toUpperCase()}`, 145, 725);
      ctx.fillText('HMAC-SHA256 VERIFIED PASS', 190, 760);

      URL.revokeObjectURL(url);
      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = `campuspass-${ticket.id.slice(0, 8)}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    };

    img.src = url;
  }

  async function confirmCancelPass() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await apiRequest(`/events/${cancelTarget.eventId}/register`, {
        method: 'DELETE',
      });
      toast({
        type: 'info',
        title: 'Pass Cancelled',
        message: res.message || 'Your seat has been released.',
      });
      setCancelTarget(null);
      await loadTickets({ silent: true });
    } catch (err) {
      toast({
        type: 'error',
        title: 'Cancellation failed',
        message: err.message || 'Could not cancel registration.',
      });
    } finally {
      setCancelling(false);
    }
  }

  async function handleLeaveWaitlist(eventId) {
    try {
      await apiRequest(`/events/${eventId}/waitlist`, { method: 'DELETE' });
      toast({ type: 'info', title: 'Left Waitlist', message: 'Removed from queue.' });
      await loadTickets({ silent: true });
    } catch (err) {
      toast({ type: 'error', title: 'Failed', message: err.message });
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <TopProgressBar active={refreshing} />

      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
              My Digital QR Passes
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Radio
                className={`h-3 w-3 ${
                  sseStatus === 'live' ? 'animate-pulse text-emerald-500' : 'text-amber-500'
                }`}
              />
              {sseStatus === 'live' ? 'Live' : 'Sync'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Cryptographically signed HMAC-SHA256 passes for instant venue gate entry.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Browse More Events
        </Link>
      </div>

      {loading ? (
        <TicketSkeleton count={2} />
      ) : tickets.length === 0 && waitlist.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <Ticket className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            No passes or waitlist entries yet
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Reserve a seat at an upcoming event to receive your digital QR pass.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {tickets.length > 0 && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {tickets.map((ticket, idx) => {
                const cat = getCategoryStyle(ticket.event.category);
                return (
                  <div
                    key={ticket.id}
                    style={{ animationDelay: `${idx * 65}ms` }}
                    className="group relative flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl animate-fadeSlideUp dark:border-slate-800 dark:bg-slate-900 sm:flex-row"
                  >
                    {/* Left QR Stub */}
                    <div className="relative flex flex-col items-center justify-center border-b border-dashed border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-950/60 sm:w-56 sm:shrink-0 sm:border-b-0 sm:border-r">
                      <div className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${cat.accent}`} />

                      <button
                        type="button"
                        onClick={() => setBrightTicket(ticket)}
                        title="Open Gate Bright Mode"
                        className="group/qr relative rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200 transition hover:scale-[1.03] hover:ring-indigo-400"
                      >
                        <QRCodeSVG
                          id={`qr-svg-${ticket.id}`}
                          value={ticket.qrToken}
                          size={146}
                          level="M"
                          includeMargin={false}
                        />
                        <span className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-lg bg-slate-900/80 text-white opacity-0 transition group-hover/qr:opacity-100">
                          <Maximize2 className="h-3.5 w-3.5" />
                        </span>
                      </button>

                      <span className="mt-3 font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        ID: {ticket.id.slice(0, 8).toUpperCase()}
                      </span>
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        <ShieldCheck className="h-3 w-3" />
                        HMAC-SHA256
                      </span>
                    </div>

                    {/* Right Ticket Details */}
                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cat.badge}`}>
                            {ticket.event.clubName}
                          </span>

                          {ticket.checkedIn ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Checked In
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
                              <Clock className="h-3.5 w-3.5" />
                              Ready for Gate
                            </span>
                          )}
                        </div>

                        <h2 className="mt-2.5 text-lg font-bold text-slate-900 dark:text-white">
                          {ticket.event.title}
                        </h2>

                        <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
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

                        <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {user?.name}
                            </span>
                            {user?.rollNumber ? ` • ${user.rollNumber}` : ''}
                          </div>
                          {ticket.checkedIn && ticket.checkedInAt && (
                            <div className="mt-0.5 font-medium text-emerald-700 dark:text-emerald-400">
                              Gate verified at {new Date(ticket.checkedInAt).toLocaleString()}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleCopyToken(ticket)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          {copiedId === ticket.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy Token
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownloadPng(ticket)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Save PNG
                        </button>

                        {!ticket.checkedIn && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(ticket)}
                            className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Active Waitlist Entries */}
          {waitlist.length > 0 && (
            <div>
              <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                <Hourglass className="h-5 w-5 text-amber-500" />
                My Active Waitlist Queue
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {waitlist.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/30"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-amber-500 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                          Queue #{w.position}
                        </span>
                        <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                          {w.event.clubName}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-bold text-slate-900 dark:text-white">
                        {w.event.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Auto-promotes instantly if a seat opens &bull; {w.event.venue}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLeaveWaitlist(w.eventId)}
                      className="shrink-0 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-300"
                    >
                      Leave
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Gate Bright Mode Modal */}
      {brightTicket && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-7 text-center text-slate-900 shadow-2xl animate-popIn">
            <button
              type="button"
              onClick={() => setBrightTicket(null)}
              className="absolute right-4 top-4 rounded-xl bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
            >
              <X className="h-5 w-5" />
            </button>

            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              GATE BRIGHT MODE
            </span>
            <h3 className="mt-3 text-xl font-extrabold">{brightTicket.event.title}</h3>
            <p className="mt-1 text-xs text-slate-500">
              {user?.name}
              {user?.rollNumber ? ` • ${user.rollNumber}` : ''}
            </p>

            <div className="mx-auto mt-5 inline-block rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-inner">
              <QRCodeSVG value={brightTicket.qrToken} size={230} level="M" includeMargin={false} />
            </div>

            <div className="mt-4 font-mono text-xs text-slate-500">
              PASS ID: {brightTicket.id.slice(0, 12).toUpperCase()}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        variant="danger"
        title="Cancel Digital Pass?"
        description={
          cancelTarget
            ? `Are you sure you want to release your seat for "${cancelTarget.event.title}"? If anyone is on the waitlist, the #1 student will be promoted immediately.`
            : ''
        }
        confirmLabel="Release Seat"
        cancelLabel="Keep Pass"
        loading={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={confirmCancelPass}
      />
    </div>
  );
}
