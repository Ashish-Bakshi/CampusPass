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
  Share2,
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
import { SharePassModal } from '../components/SharePassModal';
import { getCategoryStyle } from '../utils/eventUtils';
import { downloadTicketPng } from '../utils/ticketPassUtils';

export function MyTicketsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [tickets, setTickets] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [brightTicket, setBrightTicket] = useState(null);
  const [shareTicket, setShareTicket] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadTickets = useCallback(
    async ({ silent = false } = {}) => {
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
    },
    [toast]
  );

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
          title: 'Seat confirmed from waitlist',
          message: `You now have a confirmed pass for "${data.eventTitle}".`,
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
        title: 'Pass code copied',
        message: 'Ready to paste into the Gate Scanner.',
      });
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast({
        type: 'error',
        title: 'Clipboard blocked',
        message: 'Could not copy pass code to clipboard.',
      });
    }
  }

  async function handleDownloadPng(ticket) {
    try {
      await downloadTicketPng({
        ticket,
        holder: user,
        svgElementId: `qr-svg-${ticket.id}`,
      });
    } catch (err) {
      toast({
        type: 'error',
        title: 'Could not save PNG',
        message: err.message || 'Try again.',
      });
    }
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
        title: 'Pass cancelled',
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
      toast({ type: 'info', title: 'Left waitlist', message: 'Removed from the waitlist.' });
      await loadTickets({ silent: true });
    } catch (err) {
      toast({ type: 'error', title: 'Failed', message: err.message });
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <TopProgressBar active={refreshing} />

      <div className="mb-8 flex flex-col gap-3 border-b border-[#E4E4E7] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#52525B]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                sseStatus === 'live' ? 'bg-[#2563EB]' : 'bg-amber-500'
              }`}
            />
            <span>{sseStatus === 'live' ? 'Live check-in status' : 'Syncing...'}</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl">
            My Event Passes
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Show your QR code at the venue entrance, save a PNG copy, or share directly to a phone.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center self-start rounded-md border border-[#E4E4E7] bg-white px-4 py-2 text-sm font-medium text-[#18181B] hover:bg-[#F4F4F5] sm:self-auto"
        >
          Browse Events
        </Link>
      </div>

      {loading ? (
        <TicketSkeleton count={2} />
      ) : tickets.length === 0 && waitlist.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#E4E4E7] bg-white py-16 text-center">
          <Ticket className="mx-auto h-8 w-8 text-[#A1A1AA]" />
          <h3 className="mt-3 text-sm font-semibold text-[#18181B]">No passes yet</h3>
          <p className="mt-1 text-xs text-[#52525B]">
            Reserve a seat at an upcoming event to receive your digital pass.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center rounded-md bg-[#0F172A] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E293B]"
          >
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="space-y-10">
          {tickets.length > 0 && (
            <div className="space-y-4">
              {tickets.map((ticket) => {
                const cat = getCategoryStyle(ticket.event.category);
                return (
                  <div
                    key={ticket.id}
                    className="flex flex-col overflow-hidden rounded-lg border border-[#E4E4E7] bg-white sm:flex-row"
                  >
                    {/* Left QR Pane */}
                    <div className="flex flex-col items-center justify-center border-b border-[#E4E4E7] bg-[#FAFAFA] p-6 sm:w-56 sm:shrink-0 sm:border-b-0 sm:border-r">
                      <button
                        type="button"
                        onClick={() => setBrightTicket(ticket)}
                        title="Expand QR for gate scanning"
                        className="group relative rounded-md border border-[#E4E4E7] bg-white p-3 transition-colors hover:border-[#0F172A]"
                      >
                        <QRCodeSVG
                          id={`qr-svg-${ticket.id}`}
                          value={ticket.qrToken}
                          size={140}
                          level="M"
                          includeMargin={false}
                        />
                        <span className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded bg-[#0F172A] text-white opacity-0 transition-opacity group-hover:opacity-100">
                          <Maximize2 className="h-3 w-3" />
                        </span>
                      </button>

                      <span className="mt-3 font-mono text-[11px] font-medium text-[#52525B]">
                        #{ticket.id.slice(0, 8).toUpperCase()}
                      </span>
                    </div>

                    {/* Right Details Pane */}
                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className={`rounded border px-2 py-0.5 text-xs font-medium ${cat.badge}`}>
                              {ticket.event.category || 'General'}
                            </span>
                            <span className="text-xs font-medium text-[#52525B]">
                              {ticket.event.clubName}
                            </span>
                          </div>

                          {ticket.checkedIn ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Checked in
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-[#2563EB]">
                              <Clock className="h-3.5 w-3.5" />
                              Ready for entry
                            </span>
                          )}
                        </div>

                        <h2 className="mt-3 text-lg font-bold tracking-tight text-[#18181B]">
                          {ticket.event.title}
                        </h2>

                        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-[#52525B]">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-[#A1A1AA]" />
                            {new Date(ticket.event.eventDate).toLocaleString(undefined, {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-[#A1A1AA]" />
                            {ticket.event.venue}
                          </span>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] pt-3 text-xs text-[#52525B]">
                          <div>
                            <span className="font-medium text-[#18181B]">{user?.name}</span>
                            {user?.rollNumber ? (
                              <span className="font-mono"> · {user.rollNumber}</span>
                            ) : (
                              ''
                            )}
                          </div>
                          {ticket.checkedIn && ticket.checkedInAt && (
                            <div className="font-mono text-emerald-700">
                              Checked in {new Date(ticket.checkedInAt).toLocaleString()}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShareTicket(ticket)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E293B]"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          Share
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownloadPng(ticket)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
                        >
                          <Download className="h-3.5 w-3.5 text-[#52525B]" />
                          Save PNG
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyToken(ticket)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
                        >
                          {copiedId === ticket.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-[#52525B]" />
                              Copy Token
                            </>
                          )}
                        </button>

                        {!ticket.checkedIn && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(ticket)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-red-600 hover:border-red-200 hover:bg-red-50"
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

          {/* Active Waitlist */}
          {waitlist.length > 0 && (
            <div className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-[#52525B]">
                <Hourglass className="h-4 w-4" />
                Active Waitlist
              </h2>
              <div className="divide-y divide-[#E4E4E7] rounded-lg border border-[#E4E4E7] bg-white">
                {waitlist.map((w) => (
                  <div
                    key={w.id}
                    className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800">
                          Position #{w.position}
                        </span>
                        <span className="text-xs font-medium text-[#52525B]">
                          {w.event.clubName}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-base font-semibold text-[#18181B]">
                        {w.event.title}
                      </h3>
                      <p className="text-xs text-[#52525B]">
                        You will be confirmed automatically if a seat opens · {w.event.venue}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLeaveWaitlist(w.eventId)}
                      className="shrink-0 self-start rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5] sm:self-auto"
                    >
                      Leave Waitlist
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Expanded Gate QR Modal */}
      {brightTicket && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/50 p-4">
          <div className="relative w-full max-w-sm rounded-lg border border-[#E4E4E7] bg-white p-6 text-center animate-fadeIn">
            <button
              type="button"
              onClick={() => setBrightTicket(null)}
              className="absolute right-4 top-4 rounded-md p-1.5 text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]"
            >
              <X className="h-4 w-4" />
            </button>

            <span className="inline-block rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium text-[#52525B]">
              ENTRY PASS
            </span>
            <h3 className="mt-3 text-lg font-bold tracking-tight text-[#18181B]">
              {brightTicket.event.title}
            </h3>
            <p className="mt-1 text-xs text-[#52525B]">
              {user?.name}
              {user?.rollNumber ? ` · ${user.rollNumber}` : ''}
            </p>

            <div className="mx-auto mt-5 inline-block rounded-md border border-[#E4E4E7] bg-white p-4">
              <QRCodeSVG value={brightTicket.qrToken} size={220} level="M" includeMargin={false} />
            </div>

            <div className="mt-4 font-mono text-xs text-[#52525B]">
              PASS #{brightTicket.id.slice(0, 12).toUpperCase()}
            </div>

            <div className="mt-5 flex items-center justify-center gap-2 border-t border-[#E4E4E7] pt-4">
              <button
                type="button"
                onClick={() => {
                  const t = brightTicket;
                  setBrightTicket(null);
                  setShareTicket(t);
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0F172A] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E293B]"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPng(brightTicket)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-4 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
              >
                <Download className="h-3.5 w-3.5 text-[#52525B]" />
                Save PNG
              </button>
            </div>
          </div>
        </div>
      )}

      <SharePassModal
        ticket={shareTicket}
        holder={user}
        svgElementId={shareTicket ? `qr-svg-${shareTicket.id}` : ''}
        onClose={() => setShareTicket(null)}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        variant="danger"
        title="Cancel this pass?"
        description={
          cancelTarget
            ? `Release your seat for "${cancelTarget.event.title}"? If another student is on the waitlist, they will receive the seat automatically.`
            : ''
        }
        confirmLabel="Release seat"
        cancelLabel="Keep pass"
        loading={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={confirmCancelPass}
      />
    </div>
  );
}
