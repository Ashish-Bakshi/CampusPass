import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Link2,
  Mail,
  MessageCircle,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import {
  buildSharePassUrl,
  downloadTicketPng,
  renderTicketPngBlob,
} from '../utils/ticketPassUtils';

export function SharePassModal({ ticket, holder, svgElementId, onClose }) {
  const { toast } = useToast();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!ticket) return null;

  const shareUrl = buildSharePassUrl(ticket.qrToken);
  const formattedDate = new Date(ticket.event.eventDate).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const shareText = `CampusPass Ticket for "${ticket.event.title}"\nVenue: ${ticket.event.venue}\nDate: ${formattedDate}\nOpen Pass: ${shareUrl}`;

  async function handleSystemShare() {
    if (!navigator.share) {
      toast({
        type: 'info',
        title: 'Use quick options below',
        message: 'Your browser does not expose native share — use Copy Image or WhatsApp/Link below.',
      });
      return;
    }

    setBusy(true);
    try {
      const pngBlob = await renderTicketPngBlob({ ticket, holder, svgElementId });
      const file = new File([pngBlob], `campuspass-${ticket.id.slice(0, 8)}.png`, {
        type: 'image/png',
      });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `CampusPass: ${ticket.event.title}`,
          text: shareText,
          files: [file],
        });
      } else {
        await navigator.share({
          title: `CampusPass: ${ticket.event.title}`,
          text: `Open my digital pass for ${ticket.event.title} (${ticket.event.venue})`,
          url: shareUrl,
        });
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        toast({
          type: 'error',
          title: 'Share cancelled or unavailable',
          message: 'Try Copy Pass Image or Copy Direct Link below.',
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyImage() {
    setBusy(true);
    try {
      const pngBlob = await renderTicketPngBlob({ ticket, holder, svgElementId });
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
        setCopiedImage(true);
        toast({
          type: 'success',
          title: 'Pass Image Copied',
          message: 'Paste directly (Ctrl+V / Cmd+V) into WhatsApp Web, Telegram, or Slack.',
        });
        setTimeout(() => setCopiedImage(false), 2500);
      } else {
        await downloadTicketPng({ ticket, holder, svgElementId });
        toast({
          type: 'info',
          title: 'Saved PNG instead',
          message: 'Image clipboard is unsupported in this browser, so the PNG was downloaded.',
        });
      }
    } catch {
      toast({
        type: 'error',
        title: 'Could not copy image',
        message: 'Try Save PNG or Copy Direct Link instead.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      toast({
        type: 'success',
        title: 'Pass Link Copied',
        message: 'Anyone with this link can open the pass directly on their phone.',
      });
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      toast({ type: 'error', title: 'Clipboard blocked', message: 'Copy the URL manually.' });
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/35 p-4">
      <div className="w-full max-w-md rounded-lg border border-[#E4E4E7] bg-white p-6 animate-fadeIn">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#E4E4E7] pb-4">
          <div>
            <h3 className="text-base font-semibold tracking-tight text-[#18181B]">
              Share Event Pass
            </h3>
            <p className="mt-0.5 text-xs text-[#52525B]">
              Send directly to your phone or friends—no login required to open the pass.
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

        <div className="mb-4 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
          <div className="text-sm font-semibold text-[#18181B]">{ticket.event.title}</div>
          <div className="mt-0.5 text-xs text-[#52525B]">
            {formattedDate} · {ticket.event.venue}
          </div>
        </div>

        <div className="space-y-2.5">
          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSystemShare}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E293B] disabled:opacity-60"
            >
              <Share2 className="h-4 w-4" />
              Share via System Sheet
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleCopyImage}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
            >
              {copiedImage ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Image Copied
                </>
              ) : (
                <>
                  <ImageIcon className="h-3.5 w-3.5 text-[#52525B]" />
                  Copy Pass Image
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => downloadTicketPng({ ticket, holder, svgElementId })}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
            >
              <Download className="h-3.5 w-3.5 text-[#52525B]" />
              Save PNG
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
              WhatsApp
            </a>

            <a
              href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(`CampusPass: ${ticket.event.title} (${ticket.event.venue})`)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
            >
              <Send className="h-3.5 w-3.5 text-[#2563EB]" />
              Telegram
            </a>

            <a
              href={`mailto:?subject=${encodeURIComponent(`CampusPass Ticket: ${ticket.event.title}`)}&body=${encodeURIComponent(shareText)}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5]"
            >
              <Mail className="h-3.5 w-3.5 text-[#52525B]" />
              Email
            </a>
          </div>

          <div className="pt-1">
            <div className="flex items-center gap-2 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] p-1.5">
              <Link2 className="ml-1.5 h-3.5 w-3.5 shrink-0 text-[#52525B]" />
              <input
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.target.select()}
                className="min-w-0 flex-1 bg-transparent font-mono text-[11px] text-[#52525B] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex shrink-0 items-center gap-1 rounded bg-[#0F172A] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#1E293B]"
              >
                {copiedLink ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedLink ? 'Copied' : 'Copy link'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
