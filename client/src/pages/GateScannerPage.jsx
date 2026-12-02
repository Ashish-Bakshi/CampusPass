import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ClipboardPaste,
  Loader2,
  QrCode,
  Radio,
  ShieldAlert,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { TopProgressBar } from '../components/BrandLoader';
import { playScanFeedbackTone } from '../utils/eventUtils';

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
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [loadingEvents, setLoadingEvents] = useState(true);

  const scannerRef = useRef(null);
  const verifyingLockRef = useRef(false);
  const lastTokenRef = useRef({ token: '', time: 0 });
  const selectedEventRef = useRef(selectedEventId);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    selectedEventRef.current = selectedEventId;
  }, [selectedEventId]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const loadEvents = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoadingEvents(true);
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
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  const loadEventLogs = useCallback(async (eventId) => {
    if (!eventId) return;
    try {
      const data = await apiRequest(`/tickets/logs/${eventId}`);
      setHistory(
        (data.logs || []).map((log) => ({
          id: log.id,
          scannedAt: new Date(log.createdAt).toLocaleTimeString(),
          status: log.status,
          color:
            log.status === 'VALID'
              ? 'green'
              : log.status === 'ALREADY_CHECKED_IN'
                ? 'yellow'
                : 'red',
          student: log.studentName
            ? { name: log.studentName, rollNumber: log.studentRoll }
            : null,
          message: log.reason || log.status,
        }))
      );
    } catch {
      // Ignore audit history load failure
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    if (selectedEventId) {
      void loadEventLogs(selectedEventId);
    }
  }, [selectedEventId, loadEventLogs]);

  const { status: sseStatus } = useRealtimeEvents({
    onEventUpdated: () => void loadEvents({ silent: true }),
    onTicketCheckedIn: () => void loadEvents({ silent: true }),
  });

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

  const verifyToken = useCallback(
    async (tokenText) => {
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

      if (soundEnabledRef.current) {
        playScanFeedbackTone(outcome.color || 'red');
      }

      setResult(outcome);
      setHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random()}`,
          scannedAt: new Date().toLocaleTimeString(),
          ...outcome,
        },
        ...prev.slice(0, 19),
      ]);

      void loadEvents({ silent: true });
    },
    [loadEvents]
  );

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

  const activeEvent = events.find((e) => e.id === selectedEventId);
  const checkedInCount = activeEvent?.checkedInCount || 0;
  const registeredCount = activeEvent?.registeredCount || 0;
  const throughputPct =
    registeredCount > 0 ? Math.min(100, Math.round((checkedInCount / registeredCount) * 100)) : 0;

  const bannerStyles = {
    green: {
      wrapper:
        'border-emerald-400 bg-emerald-50 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-100',
      badge: 'bg-emerald-600 text-white',
      icon: CheckCircle2,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      label: 'VALID ENTRY',
    },
    yellow: {
      wrapper:
        'border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100',
      badge: 'bg-amber-500 text-white',
      icon: AlertTriangle,
      iconColor: 'text-amber-600 dark:text-amber-400',
      label: 'ALREADY CHECKED IN',
    },
    red: {
      wrapper:
        'border-red-400 bg-red-50 text-red-950 dark:border-red-700 dark:bg-red-950/60 dark:text-red-100',
      badge: 'bg-red-600 text-white',
      icon: XCircle,
      iconColor: 'text-red-600 dark:text-red-400',
      label: 'INVALID PASS',
    },
  };

  const activeStyle = result ? bannerStyles[result.color] || bannerStyles.red : null;
  const ResultIcon = activeStyle?.icon;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <TopProgressBar active={loadingEvents || verifying} />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
              Gate QR Scanner
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Radio
                className={`h-3 w-3 ${
                  sseStatus === 'live' ? 'animate-pulse text-emerald-500' : 'text-amber-500'
                }`}
              />
              {sseStatus === 'live' ? 'Live Sync' : 'Sync'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Atomic PostgreSQL check-in with HMAC-SHA256 verification and live gate audit logging.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSoundEnabled((s) => !s)}
          className={`inline-flex items-center gap-2 self-start rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-sm transition ${
            soundEnabled
              ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
              : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
          }`}
        >
          {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          Audio Chimes: {soundEnabled ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Event Selector + Live Throughput */}
      <div className="mb-6 grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Active Gate Event
          </label>
          <select
            value={selectedEventId}
            onChange={(e) => {
              setSelectedEventId(e.target.value);
              setResult(null);
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {events.length === 0 ? (
              <option value="">No events found — create one in Organizer Console</option>
            ) : (
              events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.title} ({evt.venue} &bull; {evt.registeredCount}/{evt.capacity})
                </option>
              ))
            )}
          </select>
        </div>

        <div className="flex flex-col justify-center rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/60 lg:col-span-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>Live Gate Throughput</span>
            <span className="font-mono text-indigo-600 dark:text-indigo-400">
              <AnimatedNumber value={checkedInCount} /> / {registeredCount} ({throughputPct}%)
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
              style={{ width: `${throughputPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Verification Result Banner */}
      {result && activeStyle && (
        <div
          key={`${result.status}-${result.checkedInAt || result.message}`}
          className={`mb-6 rounded-2xl border-2 p-6 shadow-lg animate-popIn ${activeStyle.wrapper}`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              <ResultIcon className={`mt-0.5 h-9 w-9 shrink-0 ${activeStyle.iconColor}`} />
              <div>
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold tracking-wide ${activeStyle.badge}`}
                >
                  {activeStyle.label}
                </span>
                <h2 className="mt-1.5 text-xl font-extrabold">{result.message}</h2>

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
              className="self-start rounded-xl border border-black/10 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-white"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Camera Scanner */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <Camera className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              Camera QR Scanner
            </h2>
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300"
              >
                <CameraOff className="h-4 w-4" />
                Stop Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                disabled={!selectedEventId}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Camera className="h-4 w-4" />
                Start Camera
              </button>
            )}
          </div>

          {cameraError && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{cameraError}</span>
            </div>
          )}

          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 dark:border-slate-800">
            <div id={SCANNER_REGION_ID} className="min-h-[260px] w-full" />
            {cameraActive && (
              <div className="pointer-events-none absolute inset-x-10 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_#34d399] animate-scanBeam" />
            )}
            {!cameraActive && (
              <div className="flex flex-col items-center justify-center py-12 text-center text-slate-400">
                <QrCode className="h-10 w-10 text-slate-500" />
                <p className="mt-2 text-xs">
                  Click &ldquo;Start Camera&rdquo; to scan a student QR pass
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Manual Token Paste + Audit Log */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <ClipboardPaste className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              Manual Token Verification
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Paste the JSON payload copied from a student&apos;s &ldquo;My Tickets&rdquo; pass for
              instant verification.
            </p>

            <form onSubmit={handleManualVerify} className="mt-4 space-y-3">
              <textarea
                rows={4}
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder='{"registrationId":"...","eventId":"...","userId":"...","signature":"..."}'
                className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={verifying || !manualToken.trim() || !selectedEventId}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-700"
                >
                  {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
                  {verifying ? 'Verifying...' : 'Verify QR Token'}
                </button>
                <button
                  type="button"
                  onClick={() => setManualToken('')}
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Clear
                </button>
              </div>
            </form>
          </div>

          {history.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Recent Gate Audit Log
              </h3>
              <ul className="max-h-44 space-y-1.5 overflow-y-auto text-xs">
                {history.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60"
                  >
                    <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                      {item.student
                        ? `${item.student.name} (${item.student.rollNumber || '—'})`
                        : item.message}
                    </span>
                    <span
                      className={`ml-2 shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                        item.color === 'green'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : item.color === 'yellow'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                            : 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300'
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
