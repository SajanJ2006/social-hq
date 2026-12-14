import { ApiError } from './client';

function records(rows, key, label) {
  if (!Array.isArray(rows) || rows.some(row => !Number.isInteger(row?.[key]) || row[key] <= 0)) {
    throw new ApiError(`The server returned an invalid ${label} directory.`);
  }
  return rows;
}
export function staffRows(rows) {
  return records(rows, 'staff_id', 'staff').map(member => {
    if (!Array.isArray(member.roles) || !member.roles.every(role => ['manager', 'door_staff'].includes(role))) {
      throw new ApiError('The server returned invalid staff roles.');
    }
    return { ...member, fname: member.fname || '', lname: member.lname || '',
      phone: member.phone || '', email: member.email || '',
      role: member.roles.includes('manager') ? 'manager' : member.roles.includes('door_staff') ? 'door_staff' : 'staff' };
  });
}
function venueRows(rows) {
  return records(rows, 'venue_id', 'venue').map(venue => ({ ...venue,
    venue_name: venue.venue_name || `Venue #${venue.venue_id}`, address: venue.address || '' }));
}
export async function loadStaffDirectory(request) {
  const [staff, venues] = await Promise.all([request('/staff/'), request('/venues/')]);
  return { staff: staffRows(staff), venues: venueRows(venues) };
}
export async function loadVenueDirectory(request) {
  const [venues, staff, events] = await Promise.all([request('/venues/'), request('/staff/'), request('/events/')]);
  const savedVenues = venueRows(venues);
  const tableGroups = await Promise.all(savedVenues.map(venue => request(`/venues/${venue.venue_id}/tables`)));
  const venueTables = tableGroups.flatMap((tables, index) => {
    if (!Array.isArray(tables) || tables.some(table => table?.venue_id !== savedVenues[index].venue_id || !Number.isInteger(table.table_no))) {
      throw new ApiError('The server returned an invalid VIP table list.');
    }
    return tables;
  });
  return { venues: savedVenues, staff: staffRows(staff), events: records(events, 'Event_id', 'event'), venueTables };
}
