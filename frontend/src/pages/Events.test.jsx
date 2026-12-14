import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthContext } from '../context/AuthContext';
import Events from './Events';
import { EVENT_TYPES, EVENT_STATUSES, eventStatusLabel, eventTypeLabel } from '../config/events';

const manager = { roles: ['manager'], staffID: 3 };
const venueData = [{ venue_id: 1, venue_name: 'Real Venue', capacity: 250 }, { venue_id: 2, venue_name: 'Second Venue', capacity: 400 }];
const baseEvent = { Event_id: 7, Event_name: 'Stored Event', Event_date: '2026-12-20', Event_type: 1, Staff_id: 3, Venue_id: 1, Start_time: '22:00:00', status: 1 };
afterEach(() => vi.restoreAllMocks());

function makeRequest(initialEvents = [baseEvent]) {
  let saved = structuredClone(initialEvents);
  return vi.fn(async (path, options = {}) => {
    if (path === '/venues/') return structuredClone(venueData);
    if (path === '/analytics/events' && !options.method) return structuredClone(saved.map(event => ({registrations:0,arrivals:0,...event})));
    if (options.method === 'POST') {
      const created = { Event_id: 8, ...options.body };
      saved = [created, ...saved];
      return created;
    }
    if (options.method === 'PUT') {
      const updated = { Event_id: Number(path.split('/').at(-1)), ...options.body };
      saved = saved.map(event => event.Event_id === updated.Event_id ? updated : event);
      return updated;
    }
    throw new Error('Unexpected request');
  });
}

function setup(request = makeRequest(), user = manager) {
  const result = render(<AuthContext.Provider value={{ user, request }}><Events /></AuthContext.Provider>);
  return { ...result, request, interaction: userEvent.setup() };
}

async function createForm(interaction) {
  await screen.findByRole('cell', { name: /Stored Event/ });
  await interaction.click(screen.getByRole('button', { name: 'Create Event', exact: true }));
  const dialog = screen.getByRole('dialog', { name: 'Create Event' });
  await interaction.type(within(dialog).getByLabelText(/Event Name/), 'New API Event');
  await interaction.selectOptions(within(dialog).getByLabelText(/^Venue/), '2');
  await interaction.selectOptions(within(dialog).getByLabelText(/Event Type/), '4');
  await interaction.type(within(dialog).getByLabelText(/Event Date/), '2026-12-25');
  await interaction.type(within(dialog).getByLabelText(/Start Time/), '21:30');
  await interaction.selectOptions(within(dialog).getByLabelText(/^Status/), '0');
  return dialog;
}

it('loads real events and shows venue capacity without an event capacity input', async () => {
  const { request } = setup();
  await screen.findByRole('cell', { name: /Stored Event/ });
  expect(request).toHaveBeenCalledWith('/analytics/events');
  expect(request).toHaveBeenCalledWith('/venues/');
  expect(screen.getByRole('cell', { name: 'Real Venue' })).toBeTruthy();
  expect(screen.getByRole('cell', { name: '250' })).toBeTruthy();
  expect(screen.getByRole('cell', { name: 'Scheduled' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Delete Stored Event' }).disabled).toBe(false);
});

it('creates with exact DDL keys, numeric codes including zero, and persists when remounted', async () => {
  const request = makeRequest();
  const { interaction, unmount } = setup(request);
  const dialog = await createForm(interaction);
  expect(within(dialog).queryByLabelText(/^Capacity/)).toBeNull();
  expect(within(dialog).getByText('Venue capacity: 400')).toBeTruthy();
  await interaction.click(within(dialog).getByRole('button', { name: 'Create Event' }));
  await screen.findByRole('cell', { name: /New API Event/ });
  const write = request.mock.calls.find(([, options]) => options?.method === 'POST');
  expect(write).toEqual(['/events/', { method: 'POST', body: {
    Event_name: 'New API Event', Event_date: '2026-12-25', Event_type: 4,
    Staff_id: 3, Venue_id: 2, Start_time: '21:30', status: 0,
  } }]);
  expect(screen.queryByRole('dialog')).toBeNull();
  unmount();
  setup(request);
  await screen.findByRole('cell', { name: /New API Event/ });
  expect(screen.getByRole('cell', { name: 'Canceled' })).toBeTruthy();
});

it('edits using Event_id and preserves the responsible manager', async () => {
  const { request, interaction } = setup(makeRequest([{ ...baseEvent, Staff_id: 11, status: 0 }]));
  await screen.findByRole('cell', { name: /Stored Event/ });
  await interaction.click(screen.getByRole('button', { name: 'Edit Stored Event' }));
  const dialog = screen.getByRole('dialog', { name: 'Edit Event' });
  expect(within(dialog).getByLabelText(/^Status/).value).toBe('0');
  await interaction.clear(within(dialog).getByLabelText(/Event Name/));
  await interaction.type(within(dialog).getByLabelText(/Event Name/), 'Renamed Event');
  await interaction.selectOptions(within(dialog).getByLabelText(/^Status/), '2');
  await interaction.click(within(dialog).getByRole('button', { name: 'Save Changes' }));
  await screen.findByRole('cell', { name: /Renamed Event/ });
  const write = request.mock.calls.find(([, options]) => options?.method === 'PUT');
  expect(write[0]).toBe('/events/7');
  expect(write[1].body).toMatchObject({ Event_name: 'Renamed Event', Staff_id: 11, status: 2 });
});

it('retains the form and does not invent a saved event after a failed API write', async () => {
  const normal = makeRequest();
  const request = vi.fn((path, options) => options?.method === 'POST' ? Promise.reject(new Error('Failed to save event')) : normal(path, options));
  const { interaction } = setup(request);
  const dialog = await createForm(interaction);
  await interaction.click(within(dialog).getByRole('button', { name: 'Create Event' }));
  expect((await within(dialog).findByRole('alert')).textContent).toContain('Failed to save event');
  expect(within(dialog).getByLabelText(/Event Name/).value).toBe('New API Event');
  expect(within(dialog).getByRole('button', { name: 'Create Event' }).disabled).toBe(false);
  expect(screen.queryByRole('cell', { name: /New API Event/ })).toBeNull();
});

it('shows a load error and can retry without using mock events', async () => {
  const normal = makeRequest();
  let failing = true;
  const request = vi.fn((...args) => failing ? Promise.reject(new Error('Backend unavailable')) : normal(...args));
  const { interaction } = setup(request);
  expect((await screen.findByRole('alert')).textContent).toContain('Backend unavailable');
  expect(screen.queryByRole('cell', { name: /Stored Event/ })).toBeNull();
  failing = false;
  await interaction.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByRole('cell', { name: /Stored Event/ });
});

it('filters canceled status zero and resets to all events', async () => {
  const { interaction } = setup(makeRequest([baseEvent, { ...baseEvent, Event_id: 8, Event_name: 'Canceled Event', status: 0 }]));
  await screen.findByRole('cell', { name: /Stored Event/ });
  await interaction.selectOptions(screen.getByLabelText('Status', { exact: true }), '0');
  expect(screen.queryByRole('cell', { name: /Stored Event/ })).toBeNull();
  expect(screen.getByRole('cell', { name: /Canceled Event/ })).toBeTruthy();
  await interaction.click(screen.getByRole('button', { name: 'Reset filters' }));
  expect(screen.getByRole('cell', { name: /Stored Event/ })).toBeTruthy();
});

it('keeps legacy status/start time visibly unset and requires explicit values when editing', async () => {
  const { interaction } = setup(makeRequest([{ ...baseEvent, Start_time: null, status: null }]));
  await screen.findByRole('cell', { name: /Stored Event/ });
  expect(screen.getByText('Start time not set')).toBeTruthy();
  expect(screen.getByRole('cell', { name: 'Not set' })).toBeTruthy();
  await interaction.click(screen.getByRole('button', { name: 'Edit Stored Event' }));
  const dialog = screen.getByRole('dialog', { name: 'Edit Event' });
  expect(within(dialog).getByLabelText(/^Status/).value).toBe('');
  expect(within(dialog).getByLabelText(/Start Time/).value).toBe('');
});

it('does not show management actions to a promoter', async () => {
  setup(makeRequest(), { roles: ['promoter'], staffID: null });
  await screen.findByRole('cell', { name: /Stored Event/ });
  expect(screen.queryByRole('button', { name: 'Create Event' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Edit Stored Event' })).toBeNull();
});

it('does not repeatedly load after unrelated parent state updates', async () => {
  const request = makeRequest();
  function Parent() {
    const [value, setValue] = useState(0);
    return <AuthContext.Provider value={{ user: manager, request }}><button onClick={() => setValue(value + 1)}>Parent update</button><Events /></AuthContext.Provider>;
  }
  const interaction = userEvent.setup();
  render(<Parent />);
  await screen.findByRole('cell', { name: /Stored Event/ });
  await interaction.click(screen.getByRole('button', { name: 'Parent update' }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
});

it('uses the approved mappings without treating zero as an empty value', () => {
  expect(EVENT_TYPES.map(item => [item.value, item.label])).toEqual([[1, 'Rap'], [2, 'EDM'], [3, 'House'], [4, 'R&B']]);
  expect(EVENT_STATUSES.map(item => [item.value, item.label])).toEqual([[0, 'Canceled'], [1, 'Scheduled'], [2, 'Active'], [3, 'Completed']]);
  expect(eventStatusLabel(0)).toBe('Canceled');
  expect(eventStatusLabel(null)).toBe('Not set');
  expect(eventTypeLabel(9)).toBe('Unknown type (9)');
});


it('shows independent event counts including real zeroes and scoped promoter totals',async()=>{
 const request=makeRequest([{...baseEvent,registrations:9,arrivals:4},{...baseEvent,Event_id:8,Event_name:'Empty Event',registrations:0,arrivals:0}]);
 setup(request,{roles:['promoter'],person_id:8,promoterID:3});
 await screen.findByRole('cell',{name:/Stored Event/});
 const first=screen.getByRole('row',{name:/Stored Event/});
 expect(within(first).getByRole('cell',{name:'9',exact:true})).toBeTruthy();
 expect(within(first).getByRole('cell',{name:'4',exact:true})).toBeTruthy();
 expect(within(screen.getByRole('row',{name:/Empty Event/})).getAllByRole('cell',{name:'0',exact:true})).toHaveLength(2);
 expect(request).toHaveBeenCalledWith('/analytics/events');
});
it('rejects invalid event counts and offers retry',async()=>{
 setup(makeRequest([{...baseEvent,registrations:1,arrivals:2}]));
 expect((await screen.findByRole('alert')).textContent).toContain('invalid event registration/arrival totals');
 expect(screen.queryByRole('row',{name:/Stored Event/})).toBeNull();
});
it('hides previous event counts immediately when the account changes',async()=>{
 const request=makeRequest([{...baseEvent,registrations:10,arrivals:5}]);const view=setup(request);
 await screen.findByRole('cell',{name:'10',exact:true});
 const pending=vi.fn(()=>new Promise(()=>{}));
 view.rerender(<AuthContext.Provider value={{request:pending,user:{person_id:88,roles:['promoter'],promoterID:4}}}><Events /></AuthContext.Provider>);
 expect(screen.queryByRole('cell',{name:'10',exact:true})).toBeNull();
});
