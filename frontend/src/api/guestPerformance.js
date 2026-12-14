import { ApiError } from './client';
import { toGuestlistEntry } from './guestlists';

function guestMetrics(data) {
  if (!Number.isInteger(data?.person_id) || data.person_id <= 0 ||
      !Number.isInteger(data.registrations) || data.registrations < 0 ||
      !Number.isInteger(data.arrivals) || data.arrivals < 0 || data.arrivals > data.registrations ||
      typeof data.conversion_rate !== 'number' || !Number.isFinite(data.conversion_rate) ||
      data.conversion_rate < 0 || data.conversion_rate > 100 ||
      !['New Guest','First-time','Returning','Regular'].includes(data.category)) {
    throw new ApiError('The server returned invalid guest attendance totals.');
  }
  return {person_id:data.person_id,category:data.category,stats:{registrations:data.registrations,
    arrivals:data.arrivals,conversionRate:data.conversion_rate.toFixed(1)}};
}
export async function loadBlackbookPerformance(request) {
  const data = await request('/analytics/guests');
  const summary = data?.summary;
  if (!Array.isArray(data?.guests) || !['total_guests','attended_guests','returning_guests'].every(key => Number.isInteger(summary?.[key]) && summary[key] >= 0) ||
      summary.returning_guests > summary.attended_guests || summary.attended_guests > summary.total_guests) {
    throw new ApiError('The server returned invalid Blackbook statistics.');
  }
  const guests = data.guests.map(guestMetrics);
  if (new Set(guests.map(row => row.person_id)).size !== guests.length || summary.total_guests !== guests.length) {
    throw new ApiError('The server returned inconsistent Blackbook statistics.');
  }
  return {summary,guests};
}
export async function loadGuestPerformance(request, person_id) {
  const data = await request(`/analytics/guests/${person_id}`);
  const metrics = guestMetrics(data);
  if (metrics.person_id !== person_id || !Array.isArray(data.history)) {
    throw new ApiError('The server returned an invalid guest registration history.');
  }
  const history = data.history.map(toGuestlistEntry);
  if (history.some(row => row.person_id !== person_id) || new Set(history.map(row => row.entry_id)).size !== history.length) {
    throw new ApiError('The server returned an invalid guest registration history.');
  }
  return {...metrics,history};
}
