import { ApiError } from './client';

export async function loadEvents(request) {
  const [events, venues] = await Promise.all([request('/analytics/events'), request('/venues/')]);
  if (!Array.isArray(events) || !Array.isArray(venues)) {
    throw new ApiError('The server returned an invalid event or venue list.');
  }
  const ids = new Set();
  for (const event of events) {
    if (!Number.isInteger(event?.Event_id) || event.Event_id <= 0 || ids.has(event.Event_id) ||
        !Number.isInteger(event.registrations) || event.registrations < 0 ||
        !Number.isInteger(event.arrivals) || event.arrivals < 0 || event.arrivals > event.registrations) {
      throw new ApiError('The server returned invalid event registration/arrival totals.');
    }
    ids.add(event.Event_id);
  }
  return {
    events,
    // Existing venue API keys stay compatible; event UI uses DDL names.
    venues: venues.map(venue => ({
      Venue_id: venue.venue_id, Venue_name: venue.venue_name, Capacity: venue.capacity,
    })),
  };
}

export function createEvent(request, data) {
  return request('/events/', { method: 'POST', body: data });
}

export function updateEvent(request, Event_id, data) {
  return request(`/events/${Event_id}`, { method: 'PUT', body: data });
}
