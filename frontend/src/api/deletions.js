// These routes correspond only to delete controls already present in Sajan's UI.
export const deleteEvent = (request, event) => request(`/events/${event.Event_id}`, { method: 'DELETE' });
export const deleteGuest = (request, guest) => request(`/guests/${guest.person_id}`, { method: 'DELETE' });
export const deletePromoter = (request, promoter) => request(`/promoters/${promoter.promoter_id}`, { method: 'DELETE' });
export const deleteStaff = (request, member) => request(`/staff/${member.staff_id}`, { method: 'DELETE' });
export const deleteVenue = (request, venue) => request(`/venues/${venue.venue_id}`, { method: 'DELETE' });
export const deleteTable = (request, table) => request(`/venues/${table.venue_id}/tables/${table.table_no}`, { method: 'DELETE' });
