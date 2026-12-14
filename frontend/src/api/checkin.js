import { ApiError } from './client';
import { toGuestlistEntry } from './guestlists';

export const MAX_GROUP_SIZE = 2147483647;

function checkInEntry(data) {
  const entry = toGuestlistEntry(data);
  if (!(entry.attendance_id === null || Number.isInteger(entry.attendance_id)) ||
      !(entry.group_size === null || Number.isInteger(entry.group_size) && entry.group_size > 0) ||
      !(entry.check_in_time === null || typeof entry.check_in_time === 'string' && !Number.isNaN(Date.parse(entry.check_in_time)))) {
    throw new ApiError('The server returned invalid attendance details.');
  }
  return entry;
}

export async function loadCheckIn(request, preferredEventID = '') {
  const events = await request('/guestlist/check-in/events');
  if (!Array.isArray(events) || !events.every(event => Number.isInteger(event.Event_id) && event.status === 2 &&
      (event.Event_name === null || typeof event.Event_name === 'string') &&
      (event.Venue_name === null || typeof event.Venue_name === 'string') &&
      (event.Event_date === null || typeof event.Event_date === 'string'))) {
    throw new ApiError('The server returned an invalid active event list.');
  }
  const selected = events.find(event => String(event.Event_id) === String(preferredEventID)) || events[0];
  if (!selected) return { events, selectedEventID: '', guestlists: [] };
  const rows = await request(`/events/${selected.Event_id}/guestlist`);
  if (!Array.isArray(rows)) throw new ApiError('The server returned an invalid guestlist.');
  const guestlists = rows.map(checkInEntry);
  if (guestlists.some(entry => entry.event_id !== selected.Event_id)) {
    throw new ApiError('The server returned registrations for a different event.');
  }
  return { events, selectedEventID: String(selected.Event_id), guestlists };
}

export async function confirmArrival(request, entry, group_size) {
  const attendance = await request(`/guestlist/${entry.entry_id}/arrive`, { method: 'POST', body: { group_size } });
  if (!Number.isInteger(attendance?.attendance_id) || attendance.attendance_id <= 0 ||
      attendance.person_id !== entry.person_id || attendance.event_id !== entry.event_id ||
      !Number.isInteger(attendance.group_size) || attendance.group_size <= 0 ||
      typeof attendance.check_in_time !== 'string' || Number.isNaN(Date.parse(attendance.check_in_time))) {
    throw new ApiError('The server returned an unexpected attendance record. Reload the guestlist to confirm the arrival.');
  }
  return attendance;
}
