import { ApiError } from './client';

export async function loadOverviewTotals(request) {
  const data = await request('/analytics/overview');
  if (!['total_guests','total_promoters','total_venues','total_upcoming_events'].every(key => Number.isInteger(data?.[key]) && data[key] >= 0)) {
    throw new ApiError('The server returned invalid overview totals.');
  }
  return data;
}


function eventRow(data, status) {
  if (!Number.isInteger(data?.Event_id) || data.Event_id <= 0 || data.status !== status ||
      !(data.Event_name === null || typeof data.Event_name === 'string') ||
      !(data.Event_date === null || typeof data.Event_date === 'string') ||
      !Number.isInteger(data.registrations) || data.registrations < 0 ||
      !Number.isInteger(data.arrivals) || data.arrivals < 0 || data.arrivals > data.registrations ||
      !(data.Capacity === null || Number.isInteger(data.Capacity))) {
    throw new ApiError('The server returned invalid dashboard event data.');
  }
  return data;
}
export async function loadDashboardEvents(request) {
  const data = await request('/analytics/dashboard');
  if (!Array.isArray(data?.scheduled_events) || !Array.isArray(data?.completed_events)) {
    throw new ApiError('The server returned invalid dashboard data.');
  }
  const scheduled_events = data.scheduled_events.map(row => eventRow(row,1));
  const completed_events = data.completed_events.map(row => eventRow(row,3));
  const next_event = data.next_event === null ? null : eventRow(data.next_event,1);
  if ((next_event?.Event_id ?? null) !== (scheduled_events[0]?.Event_id ?? null)) {
    throw new ApiError('The server returned an inconsistent next event.');
  }
  return {scheduled_events,completed_events,next_event};
}
