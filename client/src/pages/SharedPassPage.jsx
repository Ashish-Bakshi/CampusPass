import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  MapPin,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { PageSplashLoader } from '../components/BrandLoader';
import { SharePassModal } from '../components/SharePassModal';
import { downloadEventIcs, getCategoryStyle } from '../utils/eventUtils';
import { decodeShareToken, downloadTicketPng } from '../utils/ticketPassUtils';

export function SharedPassPage() {
  const [searchParams] = useSearchParams();
  const [ticket, setTicket] = useState(null);
  const [holder, setHolder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [shareOpen, setShareOpen] = useState(false);

  const encodedParam = searchParams.get('p') || '';

  useEffect(() => {
    let active = true;

    async function loadSharedPass() {
      setLoading(true);
      setError('');
      try {
        if (!encodedParam) {
          throw new Error('Missing pass link token');
        }
        const rawToken = decodeShareToken(encodedParam);
        const data = await apiRequest('/tickets/pass', {
          method: 'POST',
          body: { token: rawToken },
        });
        if (active) {
          setTicket(data.ticket);
          setHolder(data.holder);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'This pass link is invalid, tampered, or cancelled.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadSharedPass();
    return () => {
      active = false;
    };
  }, [encodedParam]);

  if (loading) {
    return <PageSplashLoader label="Verifying HMAC-SHA256 pass signature..." />;
  }

  if (error || !ticket) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <div className="rounded-3xl border border-red-200 bg-white p-8 shadow-xl dark:border-red-900/60 dark:bg-slate-900">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white">
            Pass Unavailable
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{error}</p>
          <Link
            to="/login"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Ticket className="h-4 w-4" />
            Open CampusPass
          </Link>
        </div>
      </div>
    );
  }

  const cat = getCategoryStyle(ticket.event.category);
  const svgId = `shared-qr-svg-${ticket.id}`;

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl animate-popIn dark:border-slate-800 dark:bg-slate-900">
        <div className={`bg-gradient-to-br ${cat.accent} p-6 text-white`}>
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur">
              {ticket.event.clubName}
            </span>
            {ticket.checkedIn ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-xs font-bold text-white">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Checked In
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-slate-900">
                <Clock className="h-3.5 w-3.5 text-amber-500" />
                Ready for Gate
              </span>
            )}
          </div>

          <h1 className="mt-4 text-2xl font-extrabold leading-tight">{ticket.event.title}</h1>
          <p className="mt-1 text-xs text-white/85">
            {holder?.name}
            {holder?.rollNumber ? ` • ${holder.rollNumber}` : ''}
          </p>
        </div>

        {/* High-contrast white QR block for reliable gate camera scanning in any theme */}
        <div className="flex flex-col items-center border-b border-dashed border-slate-200 bg-slate-50 px-6 py-7 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <QRCodeSVG id={svgId} value={ticket.qrToken} size={220} level="M" includeMargin={false} />
          </div>
          <span className="mt-3 font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
            PASS ID: {ticket.id.slice(0, 12).toUpperCase()}
          </span>
          <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            HMAC-SHA256 Verified Pass
          </span>
        </div>

        <div className="space-y-4 p-6">
          <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2.5">
              <Calendar className="h-4 w-4 text-indigo-500" />
              <span>
                {new Date(ticket.event.eventDate).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 text-indigo-500" />
              <span>{ticket.event.venue}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
            <button
              type="button"
              onClick={() => downloadTicketPng({ ticket, holder, svgElementId: svgId })}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              Save PNG
            </button>
            <button
              type="button"
              onClick={() => downloadEventIcs(ticket.event)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Calendar
            </button>
          </div>
        </div>
      </div>

      {shareOpen && (
        <SharePassModal
          ticket={ticket}
          holder={holder}
          svgElementId={svgId}
          onClose={() => setShareOpen(false)}
        />
      )}
    </div>
  );
}
