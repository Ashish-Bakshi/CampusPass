import { useEffect, useRef, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

/**
 * Subscribes to the backend Server-Sent Events (/events/stream) feed and invokes handlers on live updates.
 */
export function useRealtimeEvents(handlers = {}) {
  const [status, setStatus] = useState('connecting');
  const handlersRef = useRef(handlers);

  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    let source;
    try {
      source = new EventSource(`${API_BASE}/events/stream`, { withCredentials: true });
    } catch {
      setStatus('offline');
      return undefined;
    }

    const eventNames = [
      'connected',
      'event:created',
      'event:updated',
      'event:deleted',
      'ticket:checked_in',
      'waitlist:promoted',
      'scan:logged',
    ];

    const listeners = eventNames.map((name) => {
      const listener = (e) => {
        if (name === 'connected') {
          setStatus('live');
          return;
        }
        try {
          const data = JSON.parse(e.data);
          handlersRef.current.onAny?.(name, data);
          if (name === 'event:created') handlersRef.current.onEventCreated?.(data);
          if (name === 'event:updated') handlersRef.current.onEventUpdated?.(data);
          if (name === 'event:deleted') handlersRef.current.onEventDeleted?.(data);
          if (name === 'ticket:checked_in') handlersRef.current.onTicketCheckedIn?.(data);
          if (name === 'waitlist:promoted') handlersRef.current.onWaitlistPromoted?.(data);
          if (name === 'scan:logged') handlersRef.current.onScanLogged?.(data);
        } catch {
          // Ignore malformed SSE payload
        }
      };
      source.addEventListener(name, listener);
      return [name, listener];
    });

    source.onopen = () => setStatus('live');
    source.onerror = () => setStatus('reconnecting');

    return () => {
      for (const [name, listener] of listeners) {
        source.removeEventListener(name, listener);
      }
      source.close();
    };
  }, []);

  return { status };
}
