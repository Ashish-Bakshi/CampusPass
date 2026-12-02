export function encodeShareToken(rawToken) {
  const bytes = new TextEncoder().encode(rawToken);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShareToken(encoded) {
  if (!encoded || typeof encoded !== 'string') return '';
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildSharePassUrl(qrToken) {
  const encoded = encodeShareToken(qrToken);
  return `${window.location.origin}/pass?p=${encoded}`;
}

export function renderTicketPngBlob({ ticket, holder, svgElementId }) {
  return new Promise((resolve, reject) => {
    const svgEl = document.getElementById(svgElementId);
    if (!svgEl) {
      reject(new Error('QR element not found'));
      return;
    }

    const svgData = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 820;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, canvas.width, 130);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 28px "Plus Jakarta Sans", Inter, sans-serif';
        ctx.fillText('CampusPass Event Ticket', 36, 58);
        ctx.font = '18px "Plus Jakarta Sans", Inter, sans-serif';
        ctx.fillStyle = '#CBD5E1';
        ctx.fillText(ticket.event.clubName || '', 36, 94);

        ctx.fillStyle = '#18181B';
        ctx.font = 'bold 26px "Plus Jakarta Sans", Inter, sans-serif';
        ctx.fillText((ticket.event.title || '').slice(0, 40), 36, 185);

        ctx.fillStyle = '#52525B';
        ctx.font = '18px "Plus Jakarta Sans", Inter, sans-serif';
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
          `Attendee: ${holder?.name || ''}${holder?.rollNumber ? ` (${holder.rollNumber})` : ''}`,
          36,
          288
        );

        ctx.drawImage(img, 145, 330, 350, 350);

        ctx.fillStyle = '#52525B';
        ctx.font = '15px "JetBrains Mono", monospace';
        ctx.fillText(`PASS ID: ${ticket.id.toUpperCase()}`, 145, 725);
        ctx.fillText('VERIFIED CAMPUS EVENT PASS', 185, 760);

        URL.revokeObjectURL(url);
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Failed to encode PNG'));
        }, 'image/png');
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to render QR SVG'));
    };

    img.src = url;
  });
}

export async function downloadTicketPng({ ticket, holder, svgElementId }) {
  const blob = await renderTicketPngBlob({ ticket, holder, svgElementId });
  const pngUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = pngUrl;
  a.download = `campuspass-${ticket.id.slice(0, 8)}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(pngUrl);
}
