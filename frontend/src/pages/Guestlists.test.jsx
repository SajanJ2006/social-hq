import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthContext } from '../context/AuthContext';
import { ApiError } from '../api/client';
import Guestlists from './Guestlists';
import { guestlistTotals } from '../config/guestlists';

const events = [{ Event_id: 7, Event_name: 'Real Friday' }, { Event_id: 8, Event_name: 'Real Saturday' }];
const promoters = [{ promoter_id: 3, name: 'Real Promoter' }, { promoter_id: 4, name: 'Other Promoter' }];
const stored = { entry_id: 90, person_id: 101, event_id: 7, promoter_id: 3, date_added: '2026-12-13',
  fname: 'Stored', lname: 'Guest', phone: '4035550199', guest_name: 'Stored Guest',
  event_name: 'Real Friday', promoter_name: 'Real Promoter', status: 1, arrived: false };
const manager = { roles: ['manager'], promoterID: null };
afterEach(() => vi.restoreAllMocks());

function makeRequest(initial = [stored], ownPromoter = null, directory = [stored]) {
  let rows = structuredClone(initial);
  return vi.fn(async (path, options = {}) => {
    if (path === '/events/' && !options.method) return structuredClone(events);
    if (path === '/guestlist/promoters') return structuredClone(promoters.filter(p => !ownPromoter || p.promoter_id === ownPromoter));
    if (path === '/guestlist/' && !options.method) return structuredClone(rows.filter(row => !ownPromoter || row.promoter_id === ownPromoter));
    if (path.startsWith('/guestlist/guest-search?')) {
      const query = new URLSearchParams(path.split('?')[1]).get('q').toLowerCase();
      return { guests: directory.filter(guest => [guest.fname, guest.lname, guest.phone].some(value => value.toLowerCase().includes(query)))
        .map(({ person_id, fname, lname, phone }) => ({ person_id, fname, lname, phone })), has_more: false };
    }
    if (options.method === 'POST') {
      const data = options.body;
      const event_id = Number(path.split('/')[2]);
      const contact = data.person_id ? directory.find(guest => guest.person_id === data.person_id) : data.guest;
      const saved = { ...stored, ...contact, entry_id: 91, person_id: data.person_id || 205, event_id,
        event_name: events.find(event => event.Event_id === event_id).Event_name,
        promoter_id: data.promoter_id, promoter_name: promoters.find(p => p.promoter_id === data.promoter_id).name,
        status: data.status, guest_name: `${contact.fname} ${contact.lname}` };
      rows.push(saved);
      return structuredClone(saved);
    }
    if (options.method === 'PUT') {
      const entry_id = Number(path.split('/').at(-1));
      rows = rows.map(row => row.entry_id === entry_id ? { ...row, ...options.body,
        event_name: events.find(event => event.Event_id === options.body.event_id).Event_name,
        promoter_name: promoters.find(p => p.promoter_id === options.body.promoter_id).name } : row);
      return structuredClone(rows.find(row => row.entry_id === entry_id));
    }
    if (options.method === 'DELETE') {
      const entry_id = Number(path.split('/').at(-1));
      rows = rows.filter(row => row.entry_id !== entry_id);
      return { message: 'Guestlist entry deleted' };
    }
    throw new Error('Unexpected request');
  });
}

function setup(request = makeRequest(), user = manager) {
  const view = render(<AuthContext.Provider value={{ user, request }}><Guestlists /></AuthContext.Provider>);
  return { ...view, request, interaction: userEvent.setup() };
}

async function createForm(interaction, selectPromoter = true) {
  await screen.findByRole('cell', { name: /Stored Guest/ });
  await interaction.click(screen.getByRole('button', { name: 'Add Guest', exact: true }));
  const dialog = screen.getByRole('dialog', { name: 'Add Guest' });
  await interaction.type(within(dialog).getByRole('combobox', { name: /Search guests/ }), 'Sarah');
  await within(dialog).findByText('No matching guests found in the Blackbook.');
  await interaction.click(within(dialog).getByRole('button', { name: 'Create new guest' }));
  await interaction.type(within(dialog).getByLabelText(/First Name/), 'Sarah');
  await interaction.type(within(dialog).getByLabelText(/Last Name/), 'Visitor');
  await interaction.type(within(dialog).getByLabelText(/Phone Number/), '(403) 555-0101');
  await interaction.selectOptions(within(dialog).getByLabelText(/^Event/), '8');
  if (selectPromoter) await interaction.selectOptions(within(dialog).getByLabelText(/^Promoter/), '3');
  return dialog;
}

function statValue(title) {
  return screen.getByText(title).closest('.stat-card').querySelector('.stat-card-value').textContent;
}

it('loads real registrations, events, promoter choices and preserves search/filter controls', async () => {
  const { request, interaction } = setup();
  await screen.findByRole('cell', { name: /Stored Guest/ });
  expect(request).toHaveBeenCalledWith('/guestlist/');
  expect(request).toHaveBeenCalledWith('/events/');
  expect(request).toHaveBeenCalledWith('/guestlist/promoters');
  expect(screen.queryByText('Jessica Smith')).toBeNull();
  expect(screen.getByRole('cell', { name: 'Registered', exact: true })).toBeTruthy();
  await interaction.type(screen.getByPlaceholderText('Search guests...'), 'absent');
  expect(screen.getByText('No guestlist entry found.')).toBeTruthy();
  await interaction.clear(screen.getByPlaceholderText('Search guests...'));
  expect(screen.getByRole('cell', { name: /Stored Guest/ })).toBeTruthy();
});

it('registers a new guest with integer status and server IDs, then reloads the saved entry', async () => {
  const request = makeRequest();
  const { interaction, unmount } = setup(request);
  const dialog = await createForm(interaction);
  await interaction.click(within(dialog).getByRole('button', { name: 'Create and add to guestlist' }));
  await screen.findByRole('cell', { name: /Sarah Visitor/ });
  expect(request).toHaveBeenCalledWith('/guestlist/guest-search?q=Sarah');
  expect(request).toHaveBeenCalledWith('/events/8/guestlist', { method: 'POST', body: {
    guest: { fname: 'Sarah', lname: 'Visitor', phone: '4035550101', email: null, birthday: null, notes: null }, promoter_id: 3, status: 1, reuse_existing_guest: false,
  } });
  expect(statValue('Total Registrations')).toBe('2');
  unmount();
  setup(request);
  await screen.findByRole('cell', { name: /Sarah Visitor/ });
});

it('locks promoter identity and only displays that promoter’s registrations', async () => {
  const request = makeRequest([stored, { ...stored, entry_id: 92, promoter_id: 4, guest_name: 'Other Guest' }], 3);
  const { interaction } = setup(request, { roles: ['promoter'], promoterID: 3 });
  const dialog = await createForm(interaction, false);
  expect(screen.queryByRole('cell', { name: /Other Guest/ })).toBeNull();
  const promoter = within(dialog).getByLabelText(/^Promoter/);
  expect(promoter.disabled).toBe(true);
  expect(promoter.value).toBe('3');
  await interaction.click(within(dialog).getByRole('button', { name: 'Create and add to guestlist' }));
  await screen.findByRole('cell', { name: /Sarah Visitor/ });
  const write = request.mock.calls.find(([path, options]) => path.startsWith('/events/') && options?.method === 'POST');
  expect(write[1].body.promoter_id).toBe(3);
});

it('allows cancellation after check-in while preserving arrival totals and blocking deletion', async () => {
  const request = makeRequest([{ ...stored, arrived: true }]);
  const { interaction } = setup(request);
  await screen.findByRole('cell', { name: /Stored Guest/ });
  expect(screen.getByRole('button', { name: 'Delete guestlist entry' }).disabled).toBe(true);
  await interaction.click(screen.getByRole('button', { name: 'Edit guestlist entry' }));
  const dialog = screen.getByRole('dialog', { name: 'Edit Guestlist Entry' });
  expect(within(dialog).getByLabelText(/^Event/).disabled).toBe(true);
  expect(within(dialog).getByLabelText(/First Name/).disabled).toBe(true);
  expect(within(dialog).getByLabelText(/^Status/).disabled).toBe(false);
  await interaction.selectOptions(within(dialog).getByLabelText(/^Status/), 'cancelled');
  await interaction.click(within(dialog).getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit Guestlist Entry' })).toBeNull());
  expect(request).toHaveBeenCalledWith('/guestlist/90', { method: 'PUT', body: { event_id: 7, promoter_id: 3, status: 0 } });
  expect(screen.getByRole('cell', { name: 'Cancelled', exact: true })).toBeTruthy();
  expect(statValue('Total Registrations')).toBe('1');
  expect(statValue('Total Arrivals')).toBe('1');
  expect(statValue('Pending Arrivals')).toBe('0');
  expect(statValue('Conversion Rate')).toBe('100.0%');
});

it('deletes only after a successful API response and persists deletion after reload', async () => {
  const request = makeRequest();
  const { interaction, unmount } = setup(request);
  await screen.findByRole('cell', { name: /Stored Guest/ });
  await interaction.click(screen.getByRole('button', { name: 'Delete guestlist entry' }));
  const dialog = screen.getByRole('dialog', { name: 'Delete Guestlist Entry' });
  await interaction.click(within(dialog).getByRole('button', { name: 'Delete Entry' }));
  await screen.findByText('No guestlist entry found.');
  expect(request).toHaveBeenCalledWith('/guestlist/90', { method: 'DELETE' });
  unmount();
  setup(request);
  await screen.findByText('No guestlist entry found.');
});

it('keeps the registration and displays the server refusal if check-in happens before deletion', async () => {
  const normal = makeRequest();
  const request = vi.fn((path, options) => options?.method === 'DELETE'
    ? Promise.reject(new ApiError('Checked-in registrations cannot be deleted', 409)) : normal(path, options));
  const { interaction } = setup(request);
  await screen.findByRole('cell', { name: /Stored Guest/ });
  await interaction.click(screen.getByRole('button', { name: 'Delete guestlist entry' }));
  const dialog = screen.getByRole('dialog', { name: 'Delete Guestlist Entry' });
  await interaction.click(within(dialog).getByRole('button', { name: 'Delete Entry' }));
  expect((await within(dialog).findByRole('alert')).textContent).toContain('cannot be deleted');
  expect(screen.getByRole('cell', { name: /Stored Guest/ })).toBeTruthy();
});

it('preserves entered data on failed creation without adding a fake registration', async () => {
  const normal = makeRequest();
  const request = vi.fn((path, options) => path.startsWith('/events/') && options?.method === 'POST'
    ? Promise.reject(new ApiError('This guest is already registered for this event',409)) : normal(path, options));
  const { interaction } = setup(request);
  const dialog = await createForm(interaction);
  await interaction.click(within(dialog).getByRole('button', { name: 'Create and add to guestlist' }));
  expect((await within(dialog).findByRole('alert')).textContent).toContain('already registered');
  expect(within(dialog).getByLabelText(/First Name/).value).toBe('Sarah');
  expect(within(dialog).getByRole('button', { name: 'Create and add to guestlist' }).disabled).toBe(false);
  expect(screen.queryByRole('cell', { name: /Sarah Visitor/ })).toBeNull();
});

it('selects an existing Blackbook guest by phone and sends only their identity', async () => {
  const { request, interaction } = setup();
  await screen.findByRole('cell', { name: /Stored Guest/ });
  await interaction.click(screen.getByRole('button', { name: 'Add Guest', exact: true }));
  const dialog = screen.getByRole('dialog', { name: 'Add Guest' });
  expect(within(dialog).queryByLabelText(/First Name/)).toBeNull();
  expect(within(dialog).getByRole('button', { name: 'Add Guest' }).disabled).toBe(true);
  await interaction.type(within(dialog).getByRole('combobox', { name: /Search guests/ }), '4035550199');
  await interaction.click(await within(dialog).findByRole('option', { name: /Stored Guest.*4035550199/ }));
  expect(within(dialog).queryByLabelText(/Guest Notes/)).toBeNull();
  await interaction.selectOptions(within(dialog).getByLabelText(/^Event/), '8');
  await interaction.selectOptions(within(dialog).getByLabelText(/^Promoter/), '4');
  await interaction.click(within(dialog).getByRole('button', { name: 'Add Guest' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add Guest' })).toBeNull());
  expect(request).toHaveBeenCalledWith('/events/8/guestlist', { method: 'POST', body: {
    person_id: 101, promoter_id: 4, status: 1, reuse_existing_guest: false,
  } });
});

it('prevents repeated registration submissions while the save is pending', async () => {
  const normal = makeRequest();
  let finish;
  const request = vi.fn((path, options) => path.startsWith('/events/') && options?.method === 'POST'
    ? new Promise(resolve => { finish = () => resolve(normal(path, options)); }) : normal(path, options));
  const { interaction } = setup(request);
  const dialog = await createForm(interaction);
  await interaction.dblClick(within(dialog).getByRole('button', { name: 'Create and add to guestlist' }));
  expect(request.mock.calls.filter(([path, options]) => path.startsWith('/events/') && options?.method === 'POST')).toHaveLength(1);
  expect(within(dialog).getByLabelText(/First Name/).disabled).toBe(true);
  await interaction.click(within(dialog).getByRole('button', { name: 'Close modal' }));
  expect(screen.getByRole('dialog', { name: 'Add Guest' })).toBeTruthy();
  finish();
  await screen.findByRole('cell', { name: /Sarah Visitor/ });
});

it('shows failed loading and retries without mock fallback', async () => {
  const normal = makeRequest();
  const request = vi.fn().mockRejectedValueOnce(new Error('API unavailable')).mockImplementation(normal);
  const { interaction } = setup(request);
  expect((await screen.findByRole('alert')).textContent).toContain('API unavailable');
  expect(screen.queryByText('Jessica Smith')).toBeNull();
  expect(statValue('Total Registrations')).toBe('—');
  expect(screen.getByRole('button', { name: 'Add Guest' }).disabled).toBe(true);
  await interaction.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByRole('cell', { name: /Stored Guest/ });
});

it('does not reinterpret legacy status values as registered', async () => {
  setup(makeRequest([{ ...stored, status: 9, date_added: null }]));
  await screen.findByRole('cell', { name: /Stored Guest/ });
  expect(screen.getByText('Unknown', { exact: true })).toBeTruthy();
  expect(screen.getByText('Not set')).toBeTruthy();
  expect(statValue('Total Registrations')).toBe('0');
});

it('counts actual arrivals after cancellation without counting party size as registrations', () => {
  expect(guestlistTotals([
    { status: 'registered', arrived: false }, { status: 'cancelled', arrived: true, group_size: 3 },
    { status: 'cancelled', arrived: false },
  ])).toEqual({ registrations: 2, arrivals: 1, pending: 1, conversion: '50.0' });
});


it('creates and registers a new guest with optional details in one request and the same popup', async () => {
  const { request, interaction } = setup();
  const dialog = await createForm(interaction);
  await interaction.type(within(dialog).getByLabelText(/Email Address/), 'sarah@example.com');
  await interaction.type(within(dialog).getByLabelText(/Birthday/), '2000-01-01');
  await interaction.type(within(dialog).getByLabelText(/Guest Notes/), 'Prefers house');
  await interaction.click(within(dialog).getByRole('button', { name: 'Create and add to guestlist' }));
  await screen.findByRole('cell', { name: /Sarah Visitor/ });
  expect(request).toHaveBeenCalledWith('/events/8/guestlist', { method:'POST', body: {
    guest: { fname:'Sarah', lname:'Visitor', phone:'4035550101', email:'sarah@example.com', birthday:'2000-01-01', notes:'Prefers house' },
    promoter_id:3, status:1, reuse_existing_guest:false,
  } });
  expect(request.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(1);
});

it('distinguishes same-name guests and supports keyboard selection', async () => {
  const directory = [{...stored, fname:'Jordan', lname:'Lee'}, {...stored, person_id:102, fname:'Jordan', lname:'Lee', phone:'4035550188'}];
  const { request, interaction } = setup(makeRequest([stored], null, directory));
  await screen.findByRole('cell', { name: /Stored Guest/ });
  await interaction.click(screen.getByRole('button', { name: 'Add Guest', exact:true }));
  const dialog = screen.getByRole('dialog', { name:'Add Guest' });
  const search = within(dialog).getByRole('combobox', { name:/Search guests/ });
  await interaction.type(search, 'Jordan');
  const matches = await within(dialog).findByRole('listbox', {name:'Matching Blackbook guests'});
  expect(within(matches).getAllByRole('option')).toHaveLength(2);
  await interaction.keyboard('{ArrowDown}{Enter}');
  expect(within(dialog).getByText('4035550188')).toBeTruthy();
  await interaction.selectOptions(within(dialog).getByLabelText(/^Event/), '7');
  await interaction.selectOptions(within(dialog).getByLabelText(/^Promoter/), '3');
  await interaction.click(within(dialog).getByRole('button', { name:'Add Guest' }));
  await waitFor(() => expect(screen.queryByRole('dialog', {name:'Add Guest'})).toBeNull());
  expect(request.mock.calls.find(([, options]) => options?.method === 'POST')[1].body.person_id).toBe(102);
});

it('shows search failures with retry rather than offering creation or claiming no matches', async () => {
  const normal = makeRequest();
  let failed = true;
  const request = vi.fn((path, options) => path.startsWith('/guestlist/guest-search?') && failed
    ? Promise.reject(new ApiError('Search unavailable')) : normal(path, options));
  const { interaction } = setup(request);
  await screen.findByRole('cell', { name:/Stored Guest/ });
  await interaction.click(screen.getByRole('button', {name:'Add Guest', exact:true}));
  const dialog = screen.getByRole('dialog', {name:'Add Guest'});
  await interaction.type(within(dialog).getByRole('combobox', {name:/Search guests/}), 'Nobody');
  expect((await within(dialog).findByRole('alert')).textContent).toContain('Search unavailable');
  expect(within(dialog).queryByRole('button', {name:'Create new guest'})).toBeNull();
  expect(within(dialog).queryByText('No matching guests found in the Blackbook.')).toBeNull();
  failed = false;
  await interaction.click(within(dialog).getByRole('button', {name:'Retry search'}));
  expect(await within(dialog).findByRole('button', {name:'Create new guest'})).toBeTruthy();
});

it('ignores old search responses and does not search for one character', async () => {
  const normal = makeRequest();
  let finishOld;
  const request = vi.fn((path, options) => path === '/guestlist/guest-search?q=Old'
    ? new Promise(resolve => { finishOld = resolve; }) : normal(path, options));
  const { interaction } = setup(request);
  await screen.findByRole('cell', {name:/Stored Guest/});
  await interaction.click(screen.getByRole('button', {name:'Add Guest', exact:true}));
  const dialog = screen.getByRole('dialog', {name:'Add Guest'});
  const search = within(dialog).getByRole('combobox', {name:/Search guests/});
  await interaction.type(search, 'O');
  expect(request.mock.calls.some(([path]) => path.startsWith('/guestlist/guest-search?'))).toBe(false);
  await interaction.type(search, 'ld');
  await waitFor(() => expect(finishOld).toBeTypeOf('function'));
  await interaction.clear(search);
  await interaction.type(search, 'Stored');
  await within(dialog).findByRole('option', {name:/Stored Guest/});
  finishOld({guests:[{person_id:999, fname:'Old', lname:'Response', phone:'4035550111'}], has_more:false});
  await waitFor(() => expect(within(dialog).queryByRole('option', {name:/Old Response/})).toBeNull());
  expect(within(dialog).getByRole('option', {name:/Stored Guest/})).toBeTruthy();
});

it('prefills a new guest’s complete phone and preserves event/promoter when returning to search', async () => {
  const { interaction } = setup();
  await screen.findByRole('cell', {name:/Stored Guest/});
  await interaction.click(screen.getByRole('button', {name:'Add Guest', exact:true}));
  const dialog = screen.getByRole('dialog', {name:'Add Guest'});
  await interaction.selectOptions(within(dialog).getByLabelText(/^Event/), '8');
  await interaction.selectOptions(within(dialog).getByLabelText(/^Promoter/), '4');
  await interaction.type(within(dialog).getByRole('combobox', {name:/Search guests/}), '+1 (403) 555-0101');
  await interaction.click(await within(dialog).findByRole('button', {name:'Create new guest'}));
  expect(within(dialog).getByLabelText(/Phone Number/).value).toBe('4035550101');
  expect(within(dialog).getByLabelText(/^Event/).value).toBe('8');
  expect(within(dialog).getByLabelText(/^Promoter/).value).toBe('4');
  await interaction.click(within(dialog).getByRole('button', {name:'Back to search'}));
  expect(within(dialog).getByRole('combobox', {name:/Search guests/})).toBeTruthy();
  expect(within(dialog).getByLabelText(/^Event/).value).toBe('8');
  expect(within(dialog).getByLabelText(/^Promoter/).value).toBe('4');
});
