/**
 * Computes start/end epoch milliseconds for an event using its durationMinutes (default 120m).
 */
export function getEventWindow(event) {
  const start = new Date(event.eventDate).getTime();
  const durationMs = Math.max(15, Number(event.durationMinutes) || 120) * 60 * 1000;
  return { start, end: start + durationMs };
}

/**
 * Checks whether two events overlap in time (strictly overlapping intervals).
 */
export function eventsOverlap(a, b) {
  const winA = getEventWindow(a);
  const winB = getEventWindow(b);
  return winA.start < winB.end && winB.start < winA.end;
}

/**
 * Returns any registered events (excluding targetEvent.id) that overlap with targetEvent.
 */
export function findScheduleConflicts(targetEvent, registeredEvents = []) {
  return registeredEvents
    .filter((evt) => evt.id !== targetEvent.id && eventsOverlap(targetEvent, evt))
    .map((evt) => ({
      id: evt.id,
      title: evt.title,
      eventDate: evt.eventDate,
      durationMinutes: evt.durationMinutes || 120,
      venue: evt.venue,
    }));
}
