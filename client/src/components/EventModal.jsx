import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';

const CATEGORIES = ['General', 'Hackathon', 'Workshop', 'Cultural', 'Talk', 'Sports'];

function toLocalInputValue(dateString) {
  if (!dateString) return '';
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return '';
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

export function EventModal({ isOpen, onClose, onSave, initialEvent }) {
  const [title, setTitle] = useState('');
  const [clubName, setClubName] = useState('');
  const [category, setCategory] = useState('General');
  const [venue, setVenue] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('120');
  const [capacity, setCapacity] = useState('100');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      if (initialEvent) {
        setTitle(initialEvent.title || '');
        setClubName(initialEvent.clubName || '');
        setCategory(initialEvent.category || 'General');
        setVenue(initialEvent.venue || '');
        setEventDate(toLocalInputValue(initialEvent.eventDate));
        setDurationMinutes(String(initialEvent.durationMinutes || 120));
        setCapacity(String(initialEvent.capacity || 100));
        setDescription(initialEvent.description || '');
      } else {
        const defaultDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
        defaultDate.setHours(10, 0, 0, 0);
        setTitle('');
        setClubName('');
        setCategory('Hackathon');
        setVenue('');
        setEventDate(toLocalInputValue(defaultDate.toISOString()));
        setDurationMinutes('120');
        setCapacity('100');
        setDescription('');
      }
    }
  }, [isOpen, initialEvent]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSave({
        title,
        clubName,
        category,
        venue,
        eventDate: new Date(eventDate).toISOString(),
        durationMinutes: Number(durationMinutes),
        capacity: Number(capacity),
        description,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save event');
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    'w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#0F172A] focus:outline-none';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
      <div className="w-full max-w-xl rounded-lg border border-[#E4E4E7] bg-white p-6 animate-fadeIn">
        <div className="mb-5 flex items-start justify-between border-b border-[#E4E4E7] pb-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#18181B]">
              {initialEvent ? 'Edit Event' : 'Create New Event'}
            </h2>
            <p className="mt-0.5 text-xs text-[#52525B]">
              Updates appear immediately on the student events directory.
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

        {error && (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-[#52525B]">
                Event Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. TechNova 24-Hour Hackathon"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#52525B]">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#52525B]">
                Club or Society
              </label>
              <input
                type="text"
                required
                value={clubName}
                onChange={(e) => setClubName(e.target.value)}
                placeholder="e.g. ACM Student Chapter"
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#52525B]">Venue</label>
              <input
                type="text"
                required
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g. Main Auditorium"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#52525B]">
                Seat Capacity
              </label>
              <input
                type="number"
                required
                min={initialEvent ? initialEvent.registeredCount : 1}
                max={10000}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#52525B]">
                Duration (min)
              </label>
              <input
                type="number"
                required
                min={15}
                max={2880}
                step={15}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#52525B]">
                Date &amp; Time
              </label>
              <input
                type="datetime-local"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#52525B]">Description</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the event schedule, eligibility, and highlights..."
              className={inputClass}
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E4E4E7] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#E4E4E7] bg-white px-4 py-2 text-sm font-medium text-[#18181B] hover:bg-[#F4F4F5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-md bg-[#0F172A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E293B] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Saving...' : initialEvent ? 'Save changes' : 'Publish event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
