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
        message: 'Your desktop browser does not expose native share — use Copy Image or WhatsApp/Link below.',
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
          text: `Open my digital QR pass for ${ticket.event.title} (${ticket.event.venue})`,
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
          title: 'Pass Image Copied!',
          message: 'Paste directly (Ctrl+V / Cmd+V) into WhatsApp Web, Telegram, or Slack.',
        });
        setTimeout(() => setCopiedImage(false), 2500);
      } else {
        await downloadTicketPng({ ticket, holder, svgElementId });
        toast({
          type: 'info',
          title: 'Downloaded PNG instead',
          message: 'Image clipboard is unsupported in this browser, so the PNG was saved.',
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
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl animate-popIn dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Share Digital Pass
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Send directly to WhatsApp, Telegram, Email, or open on a phone without logging in.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            {ticket.event.title}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {formattedDate} &bull; {ticket.event.venue}
          </div>
        </div>

        <div className="space-y-2.5">
          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSystemShare}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 hover:brightness-110 disabled:opacity-60"
            >
              <Share2 className="h-4 w-4" />
              Share via System Sheet (Phone / Apps)
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleCopyImage}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {copiedImage ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  Image Copied!
                </>
              ) : (
                <>
                  <ImageIcon className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Copy QR Image
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => downloadTicketPng({ ticket, holder, svgElementId })}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-4 w-4 text-slate-600 dark:text-slate-300" />
              Save PNG
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>

            <a
              href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(`CampusPass: ${ticket.event.title} (${ticket.event.venue})`)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-300"
            >
              <Send className="h-4 w-4" />
              Telegram
            </a>

            <a
              href={`mailto:?subject=${encodeURIComponent(`CampusPass Ticket: ${ticket.event.title}`)}&body=${encodeURIComponent(shareText)}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300"
            >
              <Mail className="h-4 w-4" />
              Email
            </a>
          </div>

          <div className="pt-1">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800">
              <Link2 className="ml-1 h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.target.select()}
                className="min-w-0 flex-1 bg-transparent font-mono text-[11px] text-slate-600 focus:outline-none dark:text-slate-300"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedLink ? 'Copied' : 'Copy Link'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
