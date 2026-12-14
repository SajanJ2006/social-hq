import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthContext } from '../context/AuthContext';
import { ApiError } from '../api/client';
import Guests from './Guests';

const stored = { person: { person_id: 101, fname: 'Stored', lname: 'Guest',
  email: 'stored@example.com', phone: '4035550199' }, birthday: '2000-04-12', notes: 'Existing notes' };
afterEach(() => vi.restoreAllMocks());

function makeRequest(initial = [stored]) {
  let rows = structuredClone(initial);
  return vi.fn(async (path, options = {}) => {
    if (!options.method && path === '/guests/') return structuredClone(rows);
    const metrics=rows.map(row => ({person_id:row.person.person_id,registrations:0,arrivals:0,conversion_rate:0,category:'New Guest'}));
    if (path === '/analytics/guests') return {summary:{total_guests:rows.length,attended_guests:0,returning_guests:0},guests:metrics};
    if (path.startsWith('/analytics/guests/')) return {...metrics.find(row => row.person_id === Number(path.split('/').at(-1))),history:[]};
    const { birthday, notes, ...person } = options.body;
    if (options.method === 'POST') {
      const saved = { person: { person_id: 205, ...person }, birthday, notes };
      rows.push(saved);
      return structuredClone(saved);
    }
    if (options.method === 'PUT') {
      const person_id = Number(path.split('/').at(-1));
      const saved = { person: { person_id, ...person }, birthday, notes };
      rows = rows.map(row => row.person.person_id === person_id ? saved : row);
      return structuredClone(saved);
    }
    throw new Error('Unexpected request');
  });
}

function setup(request = makeRequest()) {
  const result = render(<AuthContext.Provider value={{ user: { roles: ['manager'], role: 'manager' }, request }}><Guests /></AuthContext.Provider>);
  return { ...result, request, interaction: userEvent.setup() };
}

async function fillCreate(interaction) {
  await screen.findByRole('heading', { name: 'Stored Guest' });
  await interaction.click(screen.getByRole('button', { name: 'Add Guest', exact: true }));
  const dialog = screen.getByRole('dialog', { name: 'Add Guest' });
  await interaction.type(within(dialog).getByLabelText(/First Name/), 'New');
  await interaction.type(within(dialog).getByLabelText(/Last Name/), 'Visitor');
  await interaction.type(within(dialog).getByLabelText(/Phone Number/), '(403) 555-0101');
  await interaction.type(within(dialog).getByLabelText(/Email Address/), 'new@example.com');
  await interaction.type(within(dialog).getByLabelText(/Birthday/), '2001-01-02');
  await interaction.type(within(dialog).getByLabelText(/Guest Notes/), 'Prefers EDM');
  return dialog;
}

it('loads server guests, preserves grid/list/search, and does not show demo history', async () => {
  const { interaction, request } = setup();
  await screen.findByRole('heading', { name: 'Stored Guest' });
  expect(request).toHaveBeenCalledWith('/guests/');
  expect(screen.queryByText('Jessica Smith')).toBeNull();
  await interaction.click(screen.getByRole('button', { name: 'List view' }));
  const row = screen.getByRole('row', { name: /Stored Guest/ });
  expect(within(row).getByRole('cell', { name: '4035550199' })).toBeTruthy();
  expect(within(row).getAllByRole('cell', { name: '0',exact:true })).toHaveLength(2);
  expect(within(row).getByRole('cell', {name:'0.0%'})).toBeTruthy();
  await interaction.type(screen.getByPlaceholderText('Search name, phone or email...'), 'absent');
  expect(screen.getByText('No guests found')).toBeTruthy();
  await interaction.clear(screen.getByPlaceholderText('Search name, phone or email...'));
  expect(screen.getByRole('row', { name: /Stored Guest/ })).toBeTruthy();
});

it('creates with the API-generated ID and reloads the saved guest after remounting', async () => {
  const request = makeRequest();
  const { interaction, unmount } = setup(request);
  const dialog = await fillCreate(interaction);
  await interaction.click(within(dialog).getByRole('button', { name: 'Add Guest' }));
  await screen.findByRole('heading', { name: 'New Visitor' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(request).toHaveBeenCalledWith('/guests/', { method: 'POST', body: {
    fname: 'New', lname: 'Visitor', phone: '4035550101', email: 'new@example.com', birthday: '2001-01-02', notes: 'Prefers EDM',
  } });
  unmount();
  setup(request);
  await screen.findByRole('heading', { name: 'New Visitor' });
});

it('edits a stored profile and uses Person_id without changing it', async () => {
  const { interaction, request } = setup();
  await screen.findByRole('heading', { name: 'Stored Guest' });
  await interaction.click(screen.getByRole('button', { name: /Stored Guest/ }));
  const profile = screen.getByRole('dialog', { name: 'Guest Profile' });
  await waitFor(() => expect(within(profile).getByRole('button', { name: 'Delete Guest' }).disabled).toBe(false));
  expect(await within(profile).findByText('No registration history')).toBeTruthy();
  await interaction.click(within(profile).getByRole('button', { name: 'Edit Profile' }));
  const dialog = screen.getByRole('dialog', { name: 'Edit Guest Profile' });
  expect(within(dialog).getByLabelText(/Guest Notes/).value).toBe('Existing notes');
  await interaction.clear(within(dialog).getByLabelText(/First Name/));
  await interaction.type(within(dialog).getByLabelText(/First Name/), 'Renamed');
  await interaction.click(within(dialog).getByRole('button', { name: 'Save Changes' }));
  await screen.findByRole('dialog', { name: 'Guest Profile' });
  expect(request).toHaveBeenCalledWith('/guests/101', { method: 'PUT', body: {
    fname: 'Renamed', lname: 'Guest', phone: '4035550199', email: 'stored@example.com', birthday: '2000-04-12', notes: 'Existing notes',
  } });
  expect(within(screen.getByRole('dialog', { name: 'Guest Profile' })).getByRole('heading', { name: 'Renamed Guest' })).toBeTruthy();
});

it.each(['POST', 'PUT'])('keeps entered data and shows an error when %s fails', async method => {
  const normal = makeRequest();
  const request = vi.fn((path, options) => options?.method === method
    ? Promise.reject(new ApiError('A person with this email or phone number already exists.', 409))
    : normal(path, options));
  const { interaction } = setup(request);
  let dialog;
  if (method === 'POST') dialog = await fillCreate(interaction);
  else {
    await screen.findByRole('heading', { name: 'Stored Guest' });
    await interaction.click(screen.getByRole('button', { name: /Stored Guest/ }));
    await interaction.click(screen.getByRole('button', { name: 'Edit Profile' }));
    dialog = screen.getByRole('dialog', { name: 'Edit Guest Profile' });
  }
  await interaction.click(within(dialog).getByRole('button', { name: method === 'POST' ? 'Add Guest' : 'Save Changes' }));
  expect((await within(dialog).findByRole('alert')).textContent).toContain('already exists');
  expect(within(dialog).getByLabelText(/First Name/).value).toBe(method === 'POST' ? 'New' : 'Stored');
  expect(within(dialog).getByRole('button', { name: method === 'POST' ? 'Add Guest' : 'Save Changes' }).disabled).toBe(false);
  expect(screen.queryByRole('heading', { name: 'New Visitor' })).toBeNull();
});

it('prevents duplicate submissions and closing the form while saving', async () => {
  const normal = makeRequest();
  let finish;
  const request = vi.fn((path, options) => options?.method === 'POST'
    ? new Promise(resolve => { finish = () => resolve(normal(path, options)); }) : normal(path, options));
  const { interaction } = setup(request);
  const dialog = await fillCreate(interaction);
  await interaction.dblClick(within(dialog).getByRole('button', { name: 'Add Guest' }));
  expect(request.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(1);
  expect(within(dialog).getByLabelText(/First Name/).disabled).toBe(true);
  await interaction.click(within(dialog).getByRole('button', { name: 'Close modal' }));
  expect(screen.getByRole('dialog', { name: 'Add Guest' })).toBeTruthy();
  finish();
  await screen.findByRole('heading', { name: 'New Visitor' });
});

it('shows load failures with retry and never falls back to demo guests', async () => {
  const normal = makeRequest();
  const request = vi.fn().mockRejectedValueOnce(new Error('Backend unavailable')).mockImplementation(normal);
  const { interaction } = setup(request);
  expect((await screen.findByRole('alert')).textContent).toContain('Backend unavailable');
  expect(screen.queryByText('Jessica Smith')).toBeNull();
  expect(screen.getByRole('button', { name: 'Add Guest' }).disabled).toBe(true);
  await interaction.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByRole('heading', { name: 'Stored Guest' });
});

it('rejects malformed server responses instead of treating them as an empty directory', async () => {
  setup(vi.fn().mockResolvedValue({ person: stored.person }));
  expect(await screen.findByText('The server returned an invalid guest list.')).toBeTruthy();
});

it('reads nullable legacy profiles without breaking the directory', async () => {
  setup(makeRequest([{ ...stored, person: { ...stored.person, email: null, phone: null }, birthday: null, notes: null }]));
  await screen.findByRole('heading', { name: 'Stored Guest' });
  expect(screen.getByText('No phone number')).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
});


it('creates a guest with email and birthday blank and reloads those null values', async () => {
  const request = makeRequest();
  const { interaction, unmount } = setup(request);
  const dialog = await fillCreate(interaction);
  const email = within(dialog).getByLabelText(/Email Address/);
  const birthday = within(dialog).getByLabelText(/Birthday/);
  expect(email.required).toBe(false);
  expect(birthday.required).toBe(false);
  await interaction.clear(email);
  await interaction.clear(birthday);
  await interaction.click(within(dialog).getByRole('button', { name: 'Add Guest' }));
  await screen.findByRole('heading', { name: 'New Visitor' });
  const write = request.mock.calls.find(([, options]) => options?.method === 'POST');
  expect(write[1].body).toMatchObject({ email: null, birthday: null });
  unmount();
  const reloaded = setup(request);
  await screen.findByRole('heading', { name: 'New Visitor' });
  await reloaded.interaction.click(screen.getByRole('button', { name: /New Visitor/ }));
  const profile = screen.getByRole('dialog', { name: 'Guest Profile' });
  expect(within(profile).getAllByText('Not provided')).toHaveLength(2);
});

it('clears an existing email and birthday without losing other profile fields', async () => {
  const { request, interaction } = setup();
  await screen.findByRole('heading', { name: 'Stored Guest' });
  await interaction.click(screen.getByRole('button', { name: /Stored Guest/ }));
  await interaction.click(screen.getByRole('button', { name: 'Edit Profile' }));
  const dialog = screen.getByRole('dialog', { name: 'Edit Guest Profile' });
  await interaction.clear(within(dialog).getByLabelText(/Email Address/));
  await interaction.clear(within(dialog).getByLabelText(/Birthday/));
  await interaction.click(within(dialog).getByRole('button', { name: 'Save Changes' }));
  const profile = await screen.findByRole('dialog', { name: 'Guest Profile' });
  expect(request).toHaveBeenCalledWith('/guests/101', { method: 'PUT', body: {
    fname: 'Stored', lname: 'Guest', phone: '4035550199', email: null, birthday: null, notes: 'Existing notes',
  } });
  expect(within(profile).getAllByText('Not provided')).toHaveLength(2);
  await interaction.click(within(profile).getByRole('button', { name: 'Edit Profile' }));
  const edit = screen.getByRole('dialog', { name: 'Edit Guest Profile' });
  expect(within(edit).getByLabelText(/Email Address/).value).toBe('');
  expect(within(edit).getByLabelText(/Birthday/).value).toBe('');
  expect(within(edit).getByLabelText(/Guest Notes/).value).toBe('Existing notes');
});
