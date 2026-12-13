import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthContext } from '../context/AuthContext';
import { ApiError } from '../api/client';
import CheckIn from './CheckIn';

const activeEvents = [
  { Event_id: 7, Event_name: 'Active Friday', Event_date: '2026-12-18', Venue_id: 2, Venue_name: 'Real Hall', status: 2 },
  { Event_id: 8, Event_name: 'Active Saturday', Event_date: '2026-12-19', Venue_id: 3, Venue_name: 'Second Hall', status: 2 },
];
const pending = { entry_id: 90, person_id: 101, event_id: 7, promoter_id: 3, date_added: '2026-12-13',
  fname: 'Pending', lname: 'Guest', phone: '4035550101', guest_name: 'Pending Guest',
  event_name: 'Active Friday', promoter_name: 'Real Promoter', status: 1, arrived: false,
  attendance_id: null, group_size: null, check_in_time: null };
const arrived = { ...pending, entry_id: 91, person_id: 102, fname: 'Arrived', phone: '4035550102',
  guest_name: 'Arrived Guest', status: 0, arrived: true, attendance_id: 50, group_size: 3, check_in_time: '2026-12-13T20:00:00' };
afterEach(() => vi.restoreAllMocks());

function makeRequest(initial = [pending, arrived], events = activeEvents) {
  let rows = structuredClone(initial);
  return vi.fn(async (path, options = {}) => {
    if (path === '/guestlist/check-in/events') return structuredClone(events);
    if (path.startsWith('/events/') && !options.method) {
      const event_id = Number(path.split('/')[2]);
      return structuredClone(rows.filter(entry => entry.event_id === event_id));
    }
    if (options.method === 'POST' && path.endsWith('/arrive')) {
      const entry_id = Number(path.split('/')[2]);
      const entry = rows.find(row => row.entry_id === entry_id);
      if (!entry || entry.arrived || entry.status !== 1) throw new ApiError('Guest has already been checked in',409);
      const attendance = { attendance_id: 100, person_id: entry.person_id, event_id: entry.event_id,
        group_size: options.body.group_size, check_in_time: '2026-12-13T21:45:00' };
      rows = rows.map(row => row.entry_id === entry_id ? { ...row, arrived: true, ...attendance } : row);
      return structuredClone(attendance);
    }
    throw new Error('Unexpected request');
  });
}

function setup(request = makeRequest(), roles = ['door_staff']) {
  const view = render(<AuthContext.Provider value={{ user: { roles }, request }}><CheckIn /></AuthContext.Provider>);
  return { ...view, request, interaction: userEvent.setup() };
}

function statValue(title) {
  return screen.getByText(title).closest('.stat-card').querySelector('.stat-card-value').textContent;
}

async function openCheckIn(interaction) {
  await screen.findByRole('cell', { name: /Pending Guest/ });
  const row = screen.getByRole('row', { name: /Pending Guest/ });
  await interaction.click(within(row).getByRole('button', { name: 'Check In', exact: true }));
  return screen.getByRole('dialog', { name: 'Confirm Guest Check-in' });
}

it('loads actual active events and operational guest contacts without requesting venue-management or Blackbook access', async () => {
  const { request, interaction } = setup();
  await screen.findByRole('cell', { name: /Pending Guest/ });
  expect(request).toHaveBeenCalledWith('/guestlist/check-in/events');
  expect(request).toHaveBeenCalledWith('/events/7/guestlist');
  expect(request.mock.calls.some(([path]) => ['/venues/','/guests/','/guestlist/promoters'].includes(path))).toBe(false);
  expect(screen.getByLabelText(/^Active Event/).value).toBe('7');
  expect(screen.getByRole('option', { name: 'Active Friday — Real Hall' })).toBeTruthy();
  expect(screen.queryByText('Jessica Smith')).toBeNull();
  expect(statValue('Registrations')).toBe('2');
  expect(statValue('Arrivals')).toBe('1');
  expect(statValue('Pending Arrivals')).toBe('1');
  expect(statValue('Conversion Rate')).toBe('50.0%');
  expect(screen.getByText('3 people admitted')).toBeTruthy();
  await interaction.type(screen.getByPlaceholderText('Search name or phone number...'), '(403) 555-0101');
  expect(screen.getByRole('cell', { name: /Pending Guest/ })).toBeTruthy();
  expect(screen.queryByRole('cell', { name: /Arrived Guest/ })).toBeNull();
  await interaction.clear(screen.getByPlaceholderText('Search name or phone number...'));
  await interaction.selectOptions(screen.getByLabelText('Status', { exact: true }), 'arrived');
  expect(screen.getByRole('cell', { name: /Arrived Guest/ })).toBeTruthy();
  expect(screen.queryByRole('cell', { name: /Pending Guest/ })).toBeNull();
});

it.each([{ roles: ['manager'] }, { roles: ['door_staff'] }, { roles: ['promoter','door_staff'] }])('saves arrival using all permitted account roles: $roles', async ({ roles }) => {
  const { request, interaction } = setup(makeRequest(), roles);
  const dialog = await openCheckIn(interaction);
  await interaction.clear(within(dialog).getByLabelText(/^Group Size/));
  await interaction.type(within(dialog).getByLabelText(/^Group Size/), '2');
  await interaction.click(within(dialog).getByRole('button', { name: 'Confirm Arrival' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Confirm Guest Check-in' })).toBeNull());
  const row = screen.getByRole('row', { name: /Pending Guest/ });
  expect(within(row).getByRole('button', { name: 'Checked In' }).disabled).toBe(true);
  expect(within(row).getByRole('cell', { name: '2', exact: true })).toBeTruthy();
  expect(within(row).getByRole('cell', { name: /9:45/ })).toBeTruthy();
  expect(request).toHaveBeenCalledWith('/guestlist/90/arrive', { method: 'POST', body: { group_size: 2 } });
  expect(statValue('Registrations')).toBe('2');
  expect(statValue('Arrivals')).toBe('2');
  expect(statValue('Pending Arrivals')).toBe('0');
  expect(statValue('Conversion Rate')).toBe('100.0%');
  expect(screen.getByText('5 people admitted')).toBeTruthy();
});

it('reloads a saved arrival after unmounting without inventing a client timestamp', async () => {
  const request = makeRequest();
  const { interaction, unmount } = setup(request);
  const dialog = await openCheckIn(interaction);
  await interaction.click(within(dialog).getByRole('button', { name: 'Confirm Arrival' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Confirm Guest Check-in' })).toBeNull());
  unmount();
  setup(request);
  await screen.findByRole('cell', { name: /Pending Guest/ });
  const row = screen.getByRole('row', { name: /Pending Guest/ });
  expect(within(row).getByRole('button', { name: 'Checked In' }).disabled).toBe(true);
  expect(within(row).getByRole('cell', { name: /9:45/ })).toBeTruthy();
});

it('switches active events and loads only the selected event’s registrations', async () => {
  const { request, interaction } = setup();
  await screen.findByRole('cell', { name: /Pending Guest/ });
  await interaction.selectOptions(screen.getByLabelText(/^Active Event/), '8');
  await screen.findByText('No guests found');
  expect(request).toHaveBeenCalledWith('/events/8/guestlist');
  expect(screen.queryByRole('cell', { name: /Pending Guest/ })).toBeNull();
  await interaction.selectOptions(screen.getByLabelText(/^Active Event/), '7');
  await screen.findByRole('cell', { name: /Pending Guest/ });
});

it('prevents double confirmation, event changes and closing the dialog while saving', async () => {
  const normal = makeRequest();
  let finish;
  const request = vi.fn((path, options) => options?.method === 'POST'
    ? new Promise(resolve => { finish = () => resolve(normal(path,options)); }) : normal(path,options));
  const { interaction } = setup(request);
  const dialog = await openCheckIn(interaction);
  await interaction.dblClick(within(dialog).getByRole('button', { name: 'Confirm Arrival' }));
  expect(request.mock.calls.filter(([,options]) => options?.method === 'POST')).toHaveLength(1);
  expect(within(dialog).getByLabelText(/^Group Size/).disabled).toBe(true);
  expect(screen.getByLabelText(/^Active Event/).disabled).toBe(true);
  await interaction.click(within(dialog).getByRole('button', { name: 'Close modal' }));
  expect(screen.getByRole('dialog', { name: 'Confirm Guest Check-in' })).toBeTruthy();
  finish();
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Confirm Guest Check-in' })).toBeNull());
});

it('retains group size and refreshes saved state when another staff member checks in first', async () => {
  const normal = makeRequest();
  let concurrent = false;
  const request = vi.fn((path,options) => {
    if (options?.method === 'POST') { concurrent = true; return Promise.reject(new ApiError('Guest has already been checked in',409)); }
    if (path === '/events/7/guestlist' && concurrent) return Promise.resolve([{ ...pending, arrived:true, attendance_id:101,group_size:4,check_in_time:'2026-12-13T22:00:00' },arrived]);
    return normal(path,options);
  });
  const { interaction } = setup(request);
  const dialog = await openCheckIn(interaction);
  await interaction.clear(within(dialog).getByLabelText(/^Group Size/));
  await interaction.type(within(dialog).getByLabelText(/^Group Size/),'2');
  await interaction.click(within(dialog).getByRole('button', { name: 'Confirm Arrival' }));
  expect((await within(dialog).findByRole('alert')).textContent).toContain('already been checked in');
  expect(within(dialog).getByLabelText(/^Group Size/).value).toBe('2');
  expect(within(dialog).getByRole('button', { name: 'Confirm Arrival' }).disabled).toBe(true);
  await waitFor(() => expect(statValue('Arrivals')).toBe('2'));
  expect(screen.getByText('7 people admitted')).toBeTruthy();
});

it('shows a confirmed-save refresh failure without offering to submit the arrival again', async () => {
  const normal = makeRequest();
  let saved = false;
  let refreshFailed = false;
  const request = vi.fn(async (path,options) => {
    if (options?.method === 'POST') { const result = await normal(path,options); saved = true; return result; }
    if (path === '/events/7/guestlist' && saved && !refreshFailed) { refreshFailed = true; throw new Error('Read unavailable'); }
    return normal(path,options);
  });
  const { interaction } = setup(request);
  const dialog = await openCheckIn(interaction);
  await interaction.click(within(dialog).getByRole('button', { name: 'Confirm Arrival' }));
  expect((await screen.findByRole('alert')).textContent).toContain('Arrival saved, but refreshing the guestlist failed');
  expect(screen.queryByRole('dialog', { name: 'Confirm Guest Check-in' })).toBeNull();
  await interaction.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByRole('cell', { name: /Pending Guest/ });
  expect(request.mock.calls.filter(([,options]) => options?.method === 'POST')).toHaveLength(1);
  expect(statValue('Arrivals')).toBe('2');
});

it('shows load errors with retry and never uses mock guests', async () => {
  const normal = makeRequest();
  const request = vi.fn().mockRejectedValueOnce(new Error('API unavailable')).mockImplementation(normal);
  const { interaction } = setup(request);
  expect((await screen.findByRole('alert')).textContent).toContain('API unavailable');
  expect(screen.queryByText('Jessica Smith')).toBeNull();
  expect(statValue('Registrations')).toBe('—');
  await interaction.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByRole('cell', { name: /Pending Guest/ });
});

it('handles no active events without requesting or showing a made-up guestlist', async () => {
  const { request } = setup(makeRequest([pending], []));
  await screen.findByText('No active events');
  expect(screen.getByLabelText(/^Active Event/).disabled).toBe(true);
  expect(screen.queryByRole('button', { name: 'Check In', exact:true })).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
  expect(statValue('Arrivals')).toBe('—');
});

it('does not fabricate party size or arrival time for incomplete legacy attendance', async () => {
  setup(makeRequest([{ ...arrived,group_size:null,check_in_time:null }]));
  await screen.findByRole('cell', { name: /Arrived Guest/ });
  expect(screen.getByText('Admitted total unavailable')).toBeTruthy();
  const row = screen.getByRole('row', { name: /Arrived Guest/ });
  expect(within(row).getAllByRole('cell', { name:'—',exact:true })).toHaveLength(2);
  expect(statValue('Arrivals')).toBe('1');
  expect(within(row).getByRole('button', { name:'Checked In' }).disabled).toBe(true);
});

it('disables cancelled, unknown and already-arrived registrations and denies promoter-only check-in', async () => {
  setup(makeRequest([pending,{...pending,entry_id:92,guest_name:'Cancelled Guest',status:0},{...pending,entry_id:93,guest_name:'Unknown Guest',status:9},arrived]),['promoter']);
  await screen.findByRole('cell', { name: /Pending Guest/ });
  expect(within(screen.getByRole('row', { name:/Pending Guest/ })).getByRole('button',{name:'Check In',exact:true}).disabled).toBe(true);
  expect(within(screen.getByRole('row', { name:/Cancelled Guest/ })).getByRole('button',{name:'Cancelled',exact:true}).disabled).toBe(true);
  expect(within(screen.getByRole('row', { name:/Unknown Guest/ })).getByRole('button',{name:'Unavailable',exact:true}).disabled).toBe(true);
});

it('rejects an attendance response for a different guest instead of displaying a false success', async () => {
  const normal = makeRequest();
  const request = vi.fn((path,options) => options?.method === 'POST'
    ? Promise.resolve({attendance_id:100,person_id:999,event_id:7,group_size:1,check_in_time:'2026-12-13T22:00:00'}) : normal(path,options));
  const { interaction } = setup(request);
  const dialog = await openCheckIn(interaction);
  await interaction.click(within(dialog).getByRole('button', { name:'Confirm Arrival' }));
  expect((await within(dialog).findByRole('alert')).textContent).toContain('unexpected attendance record');
  expect(within(dialog).getByRole('button',{name:'Confirm Arrival'}).disabled).toBe(true);
  expect(statValue('Arrivals')).toBe('1');
});
