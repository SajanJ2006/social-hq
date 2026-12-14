import { ApiError } from './client';
import { GUESTLIST_STATUS_CODES, guestlistStatusName } from '../config/guestlists';

export function toGuestlistEntry(data) {
  if (!Number.isInteger(data?.entry_id) || !Number.isInteger(data.person_id) ||
      !Number.isInteger(data.event_id) || !(data.promoter_id === null || Number.isInteger(data.promoter_id)) ||
      !(data.status === null || Number.isInteger(data.status)) || typeof data.arrived !== 'boolean' ||
      !['guest_name', 'event_name', 'promoter_name'].every(key => typeof data[key] === 'string') ||
      !['fname', 'lname', 'phone', 'date_added'].every(key => data[key] === null || typeof data[key] === 'string')) {
    throw new ApiError('The server returned an invalid guestlist entry.');
  }
  return { ...data, status: guestlistStatusName(data.status) };
}

export async function loadGuestlists(request) {
  const [entries, events, promoters] = await Promise.all([
    request('/guestlist/'), request('/events/'), request('/guestlist/promoters'),
  ]);
  if (!Array.isArray(entries) || !Array.isArray(events) || !Array.isArray(promoters) ||
      !events.every(event => Number.isInteger(event.Event_id)) ||
      !promoters.every(promoter => Number.isInteger(promoter.promoter_id) && typeof promoter.name === 'string')) {
    throw new ApiError('The server returned invalid guestlist options.');
  }
  return { guestlists: entries.map(toGuestlistEntry), events, promoters };
}

export async function lookupRegistrationGuest(request, phone) {
  const data = await request('/guestlist/guest-lookup', { method: 'POST', body: { phone } });
  if (!data || !Object.hasOwn(data, 'guest') || data.guest !== null &&
      (!Number.isInteger(data.guest?.person_id) || typeof data.guest.phone !== 'string')) {
    throw new ApiError('The server returned an invalid guest lookup.');
  }
  return data.guest;
}

export async function searchRegistrationGuests(request, query) {
  const data = await request(`/guestlist/guest-search?q=${encodeURIComponent(query.trim())}`);
  if (!data || !Array.isArray(data.guests) || data.guests.length > 10 || typeof data.has_more !== 'boolean' ||
      !data.guests.every(guest => Number.isInteger(guest?.person_id) &&
        ['fname', 'lname', 'phone'].every(key => guest[key] === null || typeof guest[key] === 'string'))) {
    throw new ApiError('The server returned invalid guest search results.');
  }
  return data;
}

function statusCode(value) {
  const code = GUESTLIST_STATUS_CODES[value];
  if (!Number.isInteger(code)) throw new ApiError('Select Registered or Cancelled before saving.');
  return code;
}

export async function createRegistration(request, data, reuseExistingGuest = false) {
  return toGuestlistEntry(await request(`/events/${data.event_id}/guestlist`, { method: 'POST', body: {
    ...(data.person_id ? { person_id: data.person_id } : { guest: {
      fname: data.fname, lname: data.lname, phone: data.phone,
      email: data.email?.trim() || null, birthday: data.birthday || null, notes: data.notes?.trim() || null,
    } }),
    promoter_id: data.promoter_id, status: statusCode(data.status), reuse_existing_guest: reuseExistingGuest,
  } }));
}

export async function updateRegistration(request, entry_id, data) {
  return toGuestlistEntry(await request(`/guestlist/${entry_id}`, { method: 'PUT', body: {
    event_id: data.event_id, promoter_id: data.promoter_id, status: statusCode(data.status),
  } }));
}

export function deleteRegistration(request, entry_id) {
  return request(`/guestlist/${entry_id}`, { method: 'DELETE' });
}
