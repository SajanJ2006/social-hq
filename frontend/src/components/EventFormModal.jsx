import { useRef, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import Modal from './Modal';
import FormField from './FormField';
import ActionButton from './ActionButton';
import { EVENT_TYPES, EVENT_STATUSES } from '../config/events';

function EventFormModal({ isOpen, onClose, onSubmit, event = null, venues = [], Staff_id }) {
  const initialForm = {
    Event_name: event?.Event_name ?? '',
    Venue_id: event?.Venue_id ?? '',
    Event_type: event?.Event_type ?? '',
    Event_date: event?.Event_date ?? '',
    Start_time: event?.Start_time ?? '',
    status: event ? (event.status ?? '') : 1,
  };
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const isEditing = Boolean(event);
  const selectedVenue = venues.find(venue => venue.Venue_id === Number(form.Venue_id));

  function handleChange(event) {
    const { name, value } = event.target;
    setForm(previous => ({ ...previous, [name]: value }));
    setError('');
  }

  function handleClose() {
    if (!inFlight.current) onClose();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    const data = {
      Event_name: form.Event_name.trim(),
      Event_date: form.Event_date,
      Event_type: Number(form.Event_type),
      Staff_id,
      Venue_id: Number(form.Venue_id),
      Start_time: form.Start_time,
      status: Number(form.status),
    };
    if (!data.Event_name || !Number.isInteger(Staff_id) || Staff_id <= 0) {
      setError('A valid event name and responsible manager are required.');
      return;
    }
    inFlight.current = true;
    setSaving(true);
    setError('');
    try {
      await onSubmit(data);
      onClose();
    } catch (failure) {
      setError(`${failure.message} If the request timed out or the server failed, reload the event list before trying again.`);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose}
      title={isEditing ? 'Edit Event' : 'Create Event'}
      description={isEditing ? 'Update your existing event information.' : 'Schedule a new event for your venue'}
      size="medium">
      <form className="form-layout" onSubmit={handleSubmit} aria-busy={saving}>
        <FormField label="Event Name" name="Event_name" value={form.Event_name}
          onChange={handleChange} placeholder="e.g. Friday Night Social" maxLength={50} disabled={saving} required />
        <div className="form-grid">
          <FormField label="Venue" name="Venue_id" type="select" value={form.Venue_id}
            onChange={handleChange} options={venues.map(venue => ({ value: venue.Venue_id, label: venue.Venue_name || `Venue ${venue.Venue_id}` }))}
            placeholder="Select a venue" disabled={saving} required
            hint={selectedVenue ? `Venue capacity: ${selectedVenue.Capacity ?? 'Not set'}` : 'Capacity is determined by the selected venue.'} />
          <FormField label="Event Type" name="Event_type" type="select" value={form.Event_type}
            onChange={handleChange} options={EVENT_TYPES} placeholder="Select an event type" disabled={saving} required />
          <FormField label="Event Date" name="Event_date" type="date" value={form.Event_date}
            onChange={handleChange} disabled={saving} required />
          <FormField label="Start Time" name="Start_time" type="time" step="1" value={form.Start_time}
            onChange={handleChange} disabled={saving} required />
          <FormField label="Status" name="status" type="select" value={form.status}
            onChange={handleChange} options={EVENT_STATUSES} disabled={saving} required />
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <ActionButton variant="secondary" onClick={handleClose} disabled={saving}>Cancel</ActionButton>
          <ActionButton type="submit" icon={isEditing ? Save : Plus} loading={saving}>
            {isEditing ? 'Save Changes' : 'Create Event'}
          </ActionButton>
        </div>
      </form>
    </Modal>
  );
}
export default EventFormModal;
