import { ApiError } from './client';

function savedVenue(data, expectedID) {
  if (!Number.isInteger(data?.venue_id) || data.venue_id <= 0 ||
      (expectedID !== undefined && data.venue_id !== expectedID) ||
      typeof data.venue_name !== 'string' || typeof data.address !== 'string' ||
      !Number.isInteger(data.capacity) || data.capacity <= 0) {
    throw new ApiError('The server returned an invalid saved venue. Reload the directory before trying again.');
  }
  return data;
}
function savedTable(data, venueID, tableNo) {
  if (data?.venue_id !== venueID || data?.table_no !== tableNo ||
      !Number.isInteger(data.section) || data.section <= 0 || !Number.isInteger(data.seats) || data.seats <= 0) {
    throw new ApiError('The server returned an invalid saved VIP table. Reload the directory before trying again.');
  }
  return data;
}
export async function createVenue(request, data) {
  return savedVenue(await request('/venues/', { method:'POST', body:data }));
}
export async function updateVenue(request, venueID, data) {
  return savedVenue(await request(`/venues/${venueID}`, { method:'PUT', body:data }), venueID);
}
export async function createVenueTable(request, venueID, data) {
  const { table_no, section, seats } = data;
  return savedTable(await request(`/venues/${venueID}/tables`, { method:'POST', body:{table_no,section,seats} }), venueID, table_no);
}
export async function updateVenueTable(request, venueID, tableNo, data) {
  const { section, seats } = data;
  return savedTable(await request(`/venues/${venueID}/tables/${tableNo}`, { method:'PUT', body:{section,seats} }), venueID, tableNo);
}
