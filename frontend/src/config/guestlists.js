// PROVISIONAL guestlist mapping, pending the team's final agreement.
// Independent of EVENT status: never use the event mapping here.
export const GUESTLIST_STATUS_CODES = { cancelled: 0, registered: 1 };
export const guestlistStatusName = value => ({ 0: 'cancelled', 1: 'registered' }[value] ?? 'unknown');

// Cancellation cannot erase an arrival that has already happened.
export function guestlistTotals(entries) {
  const eligible = entries.filter(entry => entry.status === 'registered' || entry.arrived);
  const arrivals = eligible.filter(entry => entry.arrived).length;
  return { registrations: eligible.length, arrivals, pending: eligible.length - arrivals,
    conversion: eligible.length ? (arrivals / eligible.length * 100).toFixed(1) : '0.0' };
}
