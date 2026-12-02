import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  MapPin,
  Plus,
  QrCode,
  Trash2,
  Users,
} from 'lucide-react';
import { apiRequest, downloadEventCsv } from '../api/client';
import { EventModal } from '../components/EventModal';
import { AttendeesModal } from '../components/AttendeesModal';

export function OrganizerDashboard() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [attendeesEvent, setAttendeesEvent] = useState(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/events?mine=true');
      setEvents(data.events || []);
    } catch (err) {
      setError(err.message || 'Failed to load organizer events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const summary = useMemo(() => {
    return events.reduce(
      (acc, e) => {
        acc.totalEvents += 1;
        acc.totalCapacity += e.capacity;
        acc.totalRegistered += e.registeredCount;
        acc.totalCheckedIn += e.checkedInCount || 0;
        return acc;
      },
      { totalEvents: 0, totalCapacity: 0, totalRegistered: 0, totalCheckedIn: 0 }
    );
  }, [events]);

  async function handleSaveEvent(payload) {
    if (editingEvent) {
      await apiRequest(`/events/${editingEvent.id}`, {
        method: 'PUT',
        body: payload,
      });
    } else {
      await apiRequest('/events', {
        method: 'POST',
        body: payload,
      });
    }
    await loadEvents();
  }

  async function handleDelete(event) {
    if (!window.confirm(`Delete "${event.title}"? All registrations for this event will be removed.`)) {
      return;
    }
    try {
      await apiRequest(`/events/${event.id}`, { method: 'DELETE' });
      await loadEvents();
    } catch (err) {
      setError(err.message || 'Failed to delete event');
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Organizer Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create events, track live seat occupancy, export attendees, and verify gate passes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/scanner"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4 text-indigo-600" />
            Gate Scanner
          </Link>
          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Events
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{summary.totalEvents}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Registered / Capacity
          </div>
          <div className="mt-2 text-3xl font-bold text-indigo-600">
            {summary.totalRegistered}
            <span className="text-lg font-medium text-slate-400"> / {summary.totalCapacity}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Checked In at Gate
          </div>
          <div className="mt-2 text-3xl font-bold text-emerald-600">{summary.totalCheckedIn}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Check-in Rate
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {summary.totalRegistered > 0
              ? `${Math.round((summary.totalCheckedIn / summary.totalRegistered) * 100)}%`
              : '0%'}
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <Calendar className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">No events created yet</h3>
          <p className="mt-1 text-sm text-slate-500">
            Create your first campus event to start accepting student registrations.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setModalOpen(true);
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {events.map((event) => {
            const pct = Math.min(
              100,
              Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100)
            );
            return (
              <div
                key={event.id}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {event.clubName}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {event.checkedInCount || 0} checked in
                      </span>
                    </div>

                    <h2 className="text-xl font-bold text-slate-900">{event.title}</h2>
                    <p className="max-w-3xl text-sm text-slate-600">{event.description}</p>

                    <div className="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-sm text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        {new Date(event.eventDate).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-slate-400" />
                        {event.venue}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <Users className="h-4 w-4 text-indigo-500" />
                        {event.registeredCount} / {event.capacity} seats ({pct}%)
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAttendeesEvent(event)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Users className="h-3.5 w-3.5" />
                      Attendees
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadEventCsv(event.id, event.title)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      title="Export CSV"
                    >
                      <Download className="h-3.5 w-3.5" />
                      CSV
                    </button>

                    <Link
                      to={`/scanner?eventId=${event.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Scan Gate
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingEvent(event);
                        setModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(event)}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <EventModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveEvent}
        initialEvent={editingEvent}
      />

      <AttendeesModal event={attendeesEvent} onClose={() => setAttendeesEvent(null)} />
    </div>
  );
}
