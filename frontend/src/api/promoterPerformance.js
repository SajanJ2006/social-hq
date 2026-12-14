import { ApiError } from './client';

function toStats(data) {
  if (!Number.isInteger(data?.registrations) || data.registrations < 0 ||
      !Number.isInteger(data.arrivals) || data.arrivals < 0 || data.arrivals > data.registrations ||
      !(data.attendance === null || Number.isInteger(data.attendance) && data.attendance >= data.arrivals) ||
      typeof data.conversion_rate !== 'number' || !Number.isFinite(data.conversion_rate) ||
      data.conversion_rate < 0 || data.conversion_rate > 100) {
    throw new ApiError('The server returned invalid promoter performance totals.');
  }
  return { registrations: data.registrations, arrivals: data.arrivals, attendance: data.attendance,
    conversionRate: data.conversion_rate.toFixed(1) };
}

export function toPromoter(data) {
  if (!Number.isInteger(data?.promoter_id) || data.promoter_id <= 0 ||
      !(data.person_id === null || Number.isInteger(data.person_id)) ||
      typeof data.name !== 'string' || !data.name.trim() ||
      !['alias','email','phone'].every(key => data[key] === null || typeof data[key] === 'string')) {
    throw new ApiError('The server returned an invalid promoter profile.');
  }
  return { promoter_id: data.promoter_id, person_id: data.person_id, name: data.name,
    alias: data.alias, email: data.email, phone: data.phone, stats: toStats(data) };
}

export async function loadPromoters(request) {
  const data = await request('/analytics/promoters');
  if (!Array.isArray(data)) throw new ApiError('The server returned an invalid promoter list.');
  return data.map(toPromoter);
}

export async function loadPromoterProfile(request, promoter_id) {
  const data = await request(`/analytics/promoters/${promoter_id}`);
  const promoter = toPromoter(data);
  if (promoter.promoter_id !== promoter_id || !Array.isArray(data.events)) {
    throw new ApiError('The server returned an invalid promoter performance history.');
  }
  return { ...promoter, events: data.events.map(event => {
    if (!Number.isInteger(event?.Event_id) || typeof event.Event_name !== 'string' ||
        !(event.Event_date === null || typeof event.Event_date === 'string')) {
      throw new ApiError('The server returned an invalid event performance history.');
    }
    return { Event_id: event.Event_id, Event_name: event.Event_name, Event_date: event.Event_date, ...toStats(event) };
  }) };
}

export async function loadPerformanceCard(request, isManager) {
  if (isManager) return loadPromoters(request);
  return [toPromoter(await request('/analytics/promoters/me'))];
}


function savedPromoter(data, expected) {
  const saved = toPromoter(data);
  if (!Number.isInteger(saved.person_id) || saved.person_id <= 0 ||
      (expected && (saved.promoter_id !== expected.promoter_id || saved.person_id !== expected.person_id))) {
    throw new ApiError('The server returned an invalid saved promoter identity. Reload the directory before trying again.');
  }
  return saved;
}
export async function createPromoter(request, data) {
  return savedPromoter(await request('/promoters/', {method:'POST',body:data}));
}
export async function updatePromoter(request, promoter, data) {
  return savedPromoter(await request(`/promoters/${promoter.promoter_id}`, {method:'PUT',body:data}), promoter);
}
