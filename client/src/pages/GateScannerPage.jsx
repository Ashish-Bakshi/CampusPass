import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ClipboardPaste,
  QrCode,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client';

const SCANNER_REGION_ID = 'campuspass-qr-reader';

export function GateScannerPage() {
  const [searchParams] = useSearchParams();
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(searchParams.get('eventId') || '');
  const [manualToken, setManualToken] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const scannerRef = useRef(null);
  const verifyingLockRef = useRef(false);
  const lastTokenRef = useRef({ token: '', time: 0 });
  const selectedEventRef = useRef(selectedEventId);

  useEffect(() => {
    selectedEventRef.current = selectedEventId;
  }, [selectedEventId]);

  useEffect(() => {
    async function loadEvents() {
      try {
        const data = await apiRequest('/events?mine=true');
        const list = data.events || [];
        setEvents(list);
        if (!selectedEventRef.current && list.length > 0) {
          setSelectedEventId(list[0].id);
        }
      } catch (err) {
        setResult({
          status: 'INVALID',
          color: 'red',
          message: err.message || 'Failed to load organizer events',
        });
      }
    }
    loadEvents();
  }, []);

  const stopCamera = useCallback(async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const verifyToken = useCallback(async (tokenText) => {
    const eventId = selectedEventRef.current;
    if (!eventId) {
      setResult({
        status: 'INVALID',
        color: 'red',
        message: 'Please select an event before verifying a ticket',
      });
      return;
    }

    if (verifyingLockRef.current) return;
    verifyingLockRef.current = true;
    setVerifying(true);

    let outcome;
    try {
      outcome = await apiRequest('/tickets/verify', {
        method: 'POST',
        body: { token: tokenText, eventId },
      });
    } catch (err) {
      outcome = err.data?.status
        ? err.data
        : {
            status: 'INVALID',
            color: 'red',
            valid: false,
            message: err.message || 'Verification failed',
          };
    } finally {
      verifyingLockRef.current = false;
      setVerifying(false);
    }

    setResult(outcome);
    setHistory((prev) => [
      {
        id: `${Date.now()}-${Math.random()}`,
        scannedAt: new Date().toLocaleTimeString(),
        ...outcome,
      },
      ...prev.slice(0, 9),
    ]);
  }, []);

  async function startCamera() {
    setCameraError('');
    if (!selectedEventId) {
      setCameraError('Select an event first before starting the gate camera.');
      return;
    }

    await stopCamera();

    try {
      const html5Qr = new Html5Qrcode(SCANNER_REGION_ID);
      scannerRef.current = html5Qr;

      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          const now = Date.now();
          if (
            lastTokenRef.current.token === decodedText &&
            now - lastTokenRef.current.time < 3000
          ) {
            return;
          }
          lastTokenRef.current = { token: decodedText, time: now };
          void verifyToken(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );

      setCameraActive(true);
    } catch (err) {
      setCameraError(
        err?.message ||
          'Camera unavailable or permission denied. You can still use the Manual Token Paste box below.'
      );
      await stopCamera();
    }
  }

  function handleManualVerify(e) {
    e.preventDefault();
    if (!manualToken.trim()) return;
    void verifyToken(manualToken.trim());
  }

  const bannerStyles = {
    green: {
      wrapper: 'border-emerald-300 bg-emerald-50 text-emerald-950',
      badge: 'bg-emerald-600 text-white',
      icon: CheckCircle2,
      iconColor: 'text-emerald-600',
      label: 'VALID ENTRY',
    },
    yellow: {
      wrapper: 'border-amber-300 bg-amber-50 text-amber-950',
      badge: 'bg-amber-500 text-white',
      icon: AlertTriangle,
      iconColor: 'text-amber-600',
      label: 'ALREADY CHECKED IN',
    },
    red: {
      wrapper: 'border-red-300 bg-red-50 text-red-950',
      badge: 'bg-red-600 text-white',
      icon: XCircle,
      iconColor: 'text-red-600',
      label: 'INVALID PASS',
    },
  };

  const activeStyle = result ? bannerStyles[result.color] || bannerStyles.red : null;
  const ResultIcon = activeStyle?.icon;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Gate QR Scanner</h1>
        <p className="mt-1 text-sm text-slate-500">
          Select your event, scan student QR passes with the camera, or paste a token payload for
          instant verification.
        </p>
      </div>

      {/* Event Selector */}
      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Active Gate Event
        </label>
        <select
          value={selectedEventId}
          onChange={(e) => {
            setSelectedEventId(e.target.value);
            setResult(null);
          }}
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          {events.length === 0 ? (
            <option value="">No events found — create one in Organizer Dashboard</option>
          ) : (
            events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.title} ({evt.venue} &bull; {evt.registeredCount}/{evt.capacity})
              </option>
            ))
          )}
        </select>
      </div>

      {/* Verification Result Banner */}
      {result && activeStyle && (
        <div className={`mb-6 rounded-2xl border-2 p-6 shadow-sm ${activeStyle.wrapper}`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              <ResultIcon className={`mt-0.5 h-8 w-8 shrink-0 ${activeStyle.iconColor}`} />
              <div>
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold tracking-wide ${activeStyle.badge}`}
                >
                  {activeStyle.label}
                </span>
                <h2 className="mt-1.5 text-xl font-bold">{result.message}</h2>

                {result.student && (
                  <div className="mt-2 space-y-0.5 text-sm">
                    <p>
                      <span className="font-semibold">Student:</span> {result.student.name}
                    </p>
                    <p>
                      <span className="font-semibold">Roll Number:</span>{' '}
                      <span className="font-mono font-bold">
                        {result.student.rollNumber || 'N/A'}
                      </span>
                    </p>
                    {result.checkedInAt && (
                      <p>
                        <span className="font-semibold">
                          {result.color === 'yellow' ? 'Originally checked in at:' : 'Checked in at:'}
                        </span>{' '}
                        {new Date(result.checkedInAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setResult(null)}
              className="self-start rounded-lg border border-black/10 bg-white/70 px-3 py-1.5 text-xs font-semibold hover:bg-white"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Camera Scanner */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Camera className="h-5 w-5 text-indigo-600" />
              Camera QR Scanner
            </h2>
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <CameraOff className="h-4 w-4" />
                Stop Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                disabled={!selectedEventId}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Camera className="h-4 w-4" />
                Start Camera
              </button>
            )}
          </div>

          {cameraError && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{cameraError}</span>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
            <div id={SCANNER_REGION_ID} className="min-h-[260px] w-full" />
            {!cameraActive && (
              <div className="flex flex-col items-center justify-center py-12 text-center text-slate-400">
                <QrCode className="h-10 w-10 text-slate-500" />
                <p className="mt-2 text-xs">Click &ldquo;Start Camera&rdquo; to scan a student QR pass</p>
              </div>
            )}
          </div>
        </div>

        {/* Manual Token Paste Testing */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <ClipboardPaste className="h-5 w-5 text-indigo-600" />
              Manual Token Verification
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Useful on laptops without a webcam: copy the JSON token from a student&apos;s
              &ldquo;My Tickets&rdquo; page and paste it below.
            </p>

            <form onSubmit={handleManualVerify} className="mt-4 space-y-3">
              <textarea
                rows={5}
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder='{"registrationId":"...","eventId":"...","userId":"...","signature":"..."}'
                className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={verifying || !manualToken.trim() || !selectedEventId}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {verifying ? 'Verifying...' : 'Verify QR Token'}
                </button>
                <button
                  type="button"
                  onClick={() => setManualToken('')}
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Clear
                </button>
              </div>
            </form>
          </div>

          {history.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Recent Scans This Session
              </h3>
              <ul className="max-h-40 space-y-1.5 overflow-y-auto text-xs">
                {history.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5"
                  >
                    <span className="truncate font-medium text-slate-700">
                      {item.student ? `${item.student.name} (${item.student.rollNumber || '—'})` : item.message}
                    </span>
                    <span
                      className={`ml-2 shrink-0 rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        item.color === 'green'
                          ? 'bg-emerald-100 text-emerald-700'
                          : item.color === 'yellow'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {item.status} &bull; {item.scannedAt}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
