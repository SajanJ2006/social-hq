// Event_type labels are provisional pending the group's discussion with Sajan.
export const EVENT_TYPES = [
  { value: 1, label: 'Rap' }, { value: 2, label: 'EDM' },
  { value: 3, label: 'House' }, { value: 4, label: 'R&B' },
];
export const EVENT_STATUSES = [
  { value: 0, label: 'Canceled' }, { value: 1, label: 'Scheduled' },
  { value: 2, label: 'Active' }, { value: 3, label: 'Completed' },
];
export const eventTypeLabel = value => EVENT_TYPES.find(item => item.value === value)?.label ?? (value == null ? 'Not set' : `Unknown type (${value})`);
export const eventStatusLabel = value => EVENT_STATUSES.find(item => item.value === value)?.label ?? (value == null ? 'Not set' : `Unknown status (${value})`);
export const eventStatusClass = value => ({ 0: 'cancelled', 1: 'scheduled', 2: 'active', 3: 'completed' }[value] ?? 'unknown');
