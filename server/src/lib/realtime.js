const clients = new Set();

/**
 * Registers an Express SSE response stream and keeps it alive with periodic heartbeats.
 */
export function registerSseClient(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  const client = { res };
  clients.add(client);

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, clients: clients.size })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(`: heartbeat ${Date.now()}\n\n`);
    } catch {
      clearInterval(heartbeat);
      clients.delete(client);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(client);
  });
}

/**
 * Broadcasts a typed real-time telemetry event to all connected SSE clients.
 */
export function broadcastRealtimeEvent(type, payload = {}) {
  if (clients.size === 0) return;
  const serialized = `event: ${type}\ndata: ${JSON.stringify({
    type,
    timestamp: new Date().toISOString(),
    ...payload,
  })}\n\n`;

  for (const client of clients) {
    try {
      client.res.write(serialized);
    } catch {
      clients.delete(client);
    }
  }
}

export function getConnectedClientCount() {
  return clients.size;
}
