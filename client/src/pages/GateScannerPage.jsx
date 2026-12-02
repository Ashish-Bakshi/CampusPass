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
          message: 'Please select an event before verifying a pass',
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
          'Camera unavailable or permission denied. You can paste a pass code on the right instead.'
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
      wrapper: 'border-emerald-300 bg-emerald-50 text-emerald-950',
      badge: 'bg-emerald-700 text-white',
      icon: CheckCircle2,
      iconColor: 'text-emerald-700',
      label: 'VALID ENTRY',
    },
    yellow: {
      wrapper: 'border-amber-300 bg-amber-50 text-amber-950',
      badge: 'bg-amber-600 text-white',
      icon: AlertTriangle,
      iconColor: 'text-amber-700',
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
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <TopProgressBar active={loadingEvents || verifying} />

      <div className="mb-8 flex flex-col gap-4 border-b border-[#E4E4E7] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#52525B]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                sseStatus === 'live' ? 'bg-[#2563EB]' : 'bg-amber-500'
              }`}
            />
            <span>{sseStatus === 'live' ? 'Live check-in sync' : 'Syncing...'}</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl">
            Gate Scanner
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Scan student QR passes with the camera or paste a pass code to verify entry.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSoundEnabled((s) => !s)}
          className={`inline-flex items-center gap-2 self-start rounded-md border px-3.5 py-2 text-xs font-medium transition-colors sm:self-auto ${
            soundEnabled
              ? 'border-[#0F172A] bg-[#0F172A] text-white'
              : 'border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5]'
          }`}
        >
          {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          Sound: {soundEnabled ? 'On' : 'Off'}
        </button>
      </div>

      {/* Event Selector & Progress */}
      <div className="mb-6 grid grid-cols-1 divide-y divide-[#E4E4E7] rounded-lg border border-[#E4E4E7] bg-white lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        <div className="p-5 lg:col-span-7">
          <label className="mb-1.5 block text-xs font-medium text-[#52525B]">
            Active Gate Event
          </label>
          <select
            value={selectedEventId}
            onChange={(e) => {
              setSelectedEventId(e.target.value);
              setResult(null);
            }}
            className="w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm font-medium text-[#18181B] focus:border-[#0F172A] focus:outline-none"
          >
            {events.length === 0 ? (
              <option value="">No events found — create one in Organizer Console</option>
            ) : (
              events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.title} ({evt.venue} · {evt.registeredCount}/{evt.capacity})
                </option>
              ))
            )}
          </select>
        </div>

        <div className="flex flex-col justify-center bg-[#FAFAFA] p-5 lg:col-span-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#52525B]">
            <span>Checked-In Progress</span>
            <span className="font-mono font-semibold text-[#18181B]">
              <AnimatedNumber value={checkedInCount} /> / {registeredCount} ({throughputPct}%)
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E4E4E7]">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${throughputPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Verification Result Banner */}
      {result && activeStyle && (
        <div
          key={`${result.status}-${result.checkedInAt || result.message}`}
          className={`mb-6 rounded-lg border p-6 animate-fadeIn ${activeStyle.wrapper}`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              <ResultIcon className={`mt-0.5 h-7 w-7 shrink-0 ${activeStyle.iconColor}`} />
              <div>
                <span
                  className={`inline-block rounded px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide ${activeStyle.badge}`}
                >
                  {activeStyle.label}
                </span>
                <h2 className="mt-2 text-lg font-bold tracking-tight">{result.message}</h2>

                {result.student && (
                  <div className="mt-2 space-y-0.5 text-sm">
                    <p>
                      <span className="font-medium">Student:</span> {result.student.name}
                    </p>
                    <p>
                      <span className="font-medium">Roll Number:</span>{' '}
                      <span className="font-mono font-semibold">
                        {result.student.rollNumber || 'N/A'}
                      </span>
                    </p>
                    {result.checkedInAt && (
                      <p>
                        <span className="font-medium">
                          {result.color === 'yellow' ? 'Originally checked in:' : 'Checked in at:'}
                        </span>{' '}
                        <span className="font-mono text-xs">
                          {new Date(result.checkedInAt).toLocaleString()}
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setResult(null)}
              className="self-start rounded-md border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#FAFAFA]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Split Scanner Workspace */}
      <div className="grid grid-cols-1 divide-y divide-[#E4E4E7] rounded-lg border border-[#E4E4E7] bg-white lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* Camera Pane */}
        <div className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#18181B]">
              <Camera className="h-4 w-4 text-[#52525B]" />
              Camera Scanner
            </h2>
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
              >
                <CameraOff className="h-3.5 w-3.5" />
                Stop Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                disabled={!selectedEventId}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E293B] disabled:opacity-50"
              >
                <Camera className="h-3.5 w-3.5" />
                Start Camera
              </button>
            )}
          </div>

          {cameraError && (
            <div className="mb-4 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{cameraError}</span>
            </div>
          )}

          <div className="relative overflow-hidden rounded-md border border-[#E4E4E7] bg-[#0F172A]">
            <div id={SCANNER_REGION_ID} className="min-h-[260px] w-full" />
            {cameraActive && (
              <div className="pointer-events-none absolute inset-x-10 h-0.5 bg-emerald-400 animate-scanBeam" />
            )}
            {!cameraActive && (
              <div className="flex flex-col items-center justify-center py-12 text-center text-[#94A3B8]">
                <QrCode className="h-9 w-9" />
                <p className="mt-2 text-xs">
                  Click &ldquo;Start Camera&rdquo; to scan a student QR pass
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Manual Paste + History Pane */}
        <div className="flex flex-col justify-between p-6">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#18181B]">
              <ClipboardPaste className="h-4 w-4 text-[#52525B]" />
              Manual Pass Verification
            </h2>
            <p className="mt-1 text-xs text-[#52525B]">
              Paste a pass code copied from a student&apos;s &ldquo;My Passes&rdquo; page.
            </p>

            <form onSubmit={handleManualVerify} className="mt-4 space-y-3">
              <textarea
                rows={4}
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="Paste student pass code here..."
                className="w-full rounded-md border border-[#E4E4E7] bg-white p-3 font-mono text-xs text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#0F172A] focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={verifying || !manualToken.trim() || !selectedEventId}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-[#0F172A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E293B] disabled:opacity-50"
                >
                  {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
                  {verifying ? 'Verifying...' : 'Verify Pass'}
                </button>
                <button
                  type="button"
                  onClick={() => setManualToken('')}
                  className="rounded-md border border-[#E4E4E7] bg-white px-3.5 py-2 text-sm font-medium text-[#52525B] hover:bg-[#F4F4F5]"
                >
                  Clear
                </button>
              </div>
            </form>
          </div>

          {history.length > 0 && (
            <div className="mt-6 border-t border-[#E4E4E7] pt-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                Recent Gate Scans
              </h3>
              <ul className="max-h-44 divide-y divide-[#E4E4E7] overflow-y-auto rounded-md border border-[#E4E4E7] text-xs">
                {history.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 bg-white px-3 py-2"
                  >
                    <span className="truncate font-medium text-[#18181B]">
                      {item.student
                        ? `${item.student.name} (${item.student.rollNumber || '—'})`
                        : item.message}
                    </span>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase ${
                        item.color === 'green'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : item.color === 'yellow'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-red-200 bg-red-50 text-red-700'
                      }`}
                    >
                      {item.status} · {item.scannedAt}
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
