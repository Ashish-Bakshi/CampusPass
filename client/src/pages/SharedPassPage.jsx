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
          setError(err.message || 'This pass link is invalid or has been cancelled.');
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
    return <PageSplashLoader label="Loading event pass..." />;
  }

  if (error || !ticket) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <div className="w-full rounded-lg border border-[#E4E4E7] bg-white p-8">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-bold tracking-tight text-[#18181B]">
            Pass unavailable
          </h1>
          <p className="mt-1.5 text-sm text-[#52525B]">{error}</p>
          <Link
            to="/login"
            className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#0F172A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E293B]"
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
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="overflow-hidden rounded-lg border border-[#E4E4E7] bg-white animate-fadeIn">
        <div className="border-b border-[#E4E4E7] p-6">
          <div className="flex items-center justify-between gap-2">
            <span className={`rounded border px-2 py-0.5 text-xs font-medium ${cat.badge}`}>
              {ticket.event.clubName}
            </span>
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

          <h1 className="mt-3 text-xl font-bold tracking-tight text-[#18181B]">
            {ticket.event.title}
          </h1>
          <p className="mt-1 text-xs text-[#52525B]">
            {holder?.name}
            {holder?.rollNumber ? <span className="font-mono"> · {holder.rollNumber}</span> : ''}
          </p>
        </div>

        <div className="flex flex-col items-center border-b border-[#E4E4E7] bg-[#FAFAFA] px-6 py-7">
          <div className="rounded-md border border-[#E4E4E7] bg-white p-4">
            <QRCodeSVG id={svgId} value={ticket.qrToken} size={220} level="M" includeMargin={false} />
          </div>
          <span className="mt-3 font-mono text-xs text-[#52525B]">
            PASS #{ticket.id.slice(0, 12).toUpperCase()}
          </span>
        </div>

        <div className="space-y-4 p-6">
          <div className="space-y-2 text-sm text-[#52525B]">
            <div className="flex items-center gap-2.5">
              <Calendar className="h-4 w-4 text-[#A1A1AA]" />
              <span>
                {new Date(ticket.event.eventDate).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 text-[#A1A1AA]" />
              <span>{ticket.event.venue}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-[#E4E4E7] pt-4">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0F172A] px-3 py-2 text-xs font-medium text-white hover:bg-[#1E293B]"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
            <button
              type="button"
              onClick={() => downloadTicketPng({ ticket, holder, svgElementId: svgId })}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
            >
              <Download className="h-3.5 w-3.5 text-[#52525B]" />
              Save PNG
            </button>
            <button
              type="button"
              onClick={() => downloadEventIcs(ticket.event)}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-[#52525B]" />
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
