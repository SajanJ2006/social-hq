import { expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthContext } from '../context/AuthContext';
import Venues from './Venues';

function api(initialVenues) {
  const saved = {
    venues: initialVenues ?? [
      {venue_id:1,venue_name:'Hall One',address:'First address',capacity:20},
      {venue_id:2,venue_name:'Hall Two',address:'Second address',capacity:100},
    ],
    tables: initialVenues?.length === 0 ? [] : [
      {venue_id:1,table_no:1,section:1,seats:4},
      {venue_id:2,table_no:1,section:1,seats:8},
    ],
  };
  const request = vi.fn(async (path,options = {}) => {
    const parts = path.split('/').filter(Boolean);
    const venueID = Number(parts[1]);
    const tableNo = Number(parts[3]);
    if (options.method === 'POST' && parts.length === 1) {
      const row = {venue_id:83,...options.body};
      saved.venues.push(row);return structuredClone(row);
    }
    if (options.method === 'PUT' && parts.length === 2) {
      const row = {venue_id:venueID,...options.body};
      saved.venues = saved.venues.map(venue => venue.venue_id === venueID ? row : venue);return structuredClone(row);
    }
    if (options.method === 'POST' && parts[2] === 'tables') {
      const row = {venue_id:venueID,...options.body};saved.tables.push(row);return structuredClone(row);
    }
    if (options.method === 'PUT' && parts[2] === 'tables') {
      const row = {venue_id:venueID,table_no:tableNo,...options.body};
      saved.tables = saved.tables.map(table => table.venue_id === venueID && table.table_no === tableNo ? row : table);return structuredClone(row);
    }
    if (path === '/venues/') return structuredClone(saved.venues);
    if (path === '/staff/') return [];
    if (path === '/events/') return [{Event_id:88,Event_name:'Existing Event',Event_date:'2026-12-20',Event_type:1,Venue_id:1,status:1}];
    if (parts[2] === 'tables') return structuredClone(saved.tables.filter(table => table.venue_id === venueID));
    throw new Error(`Unexpected request ${path}`);
  });
  return {request,saved};
}
function mount(request,user = {roles:['manager']}) {
  return render(<AuthContext.Provider value={{user,request}}><Venues /></AuthContext.Provider>);
}
async function setInput(dialog,interaction,label,value) {
  const input = within(dialog).getByLabelText(label);
  await interaction.clear(input);await interaction.type(input,value);
}
async function profile(interaction,name = 'Hall One') {
  await interaction.click(await screen.findByRole('button',{name:new RegExp(name)}));
  return screen.getByRole('dialog',{name:'Venue Profile'});
}
async function openForm(kind,interaction) {
  if (kind === 'new_venue') {
    await screen.findByRole('heading',{name:'Hall One'});
    await interaction.click(screen.getByRole('button',{name:'Add Venue',exact:true}));
    const dialog = screen.getByRole('dialog',{name:'Add Venue'});
    await setInput(dialog,interaction,/Venue Name/,'Created Hall');
    await setInput(dialog,interaction,/Address/,'Created address');
    await setInput(dialog,interaction,/Maximum Capacity/,'40');
    return dialog;
  }
  const modal = await profile(interaction);
  if (kind === 'edit_venue') {
    await interaction.click(within(modal).getByRole('button',{name:'Edit Venue'}));
    const dialog = screen.getByRole('dialog',{name:'Edit Venue'});
    await setInput(dialog,interaction,/Venue Name/,'Renamed Hall');
    await setInput(dialog,interaction,/Maximum Capacity/,'30');
    return dialog;
  }
  await interaction.click(within(modal).getByRole('button',{name:kind === 'new_table' ? 'Add Table' : 'Edit table 1'}));
  const dialog = screen.getByRole('dialog',{name:kind === 'new_table' ? 'Add Table' : 'Edit Table'});
  if (kind === 'new_table') await setInput(dialog,interaction,/Table Number/,'2');
  else expect(within(dialog).getByLabelText(/Table Number/).disabled).toBe(true);
  await setInput(dialog,interaction,/Section/,'3');
  await setInput(dialog,interaction,/Seating Capacity/,'6');
  return dialog;
}
const kinds = ['new_venue','edit_venue','new_table','edit_table'];
const submitLabel = kind => kind === 'new_venue' ? 'Add Venue' : kind === 'new_table' ? 'Add Table' : 'Save Changes';

it.each(kinds)('saves %s using real API identities and preserves it after remount',async kind => {
  const {request,saved} = api();
  const view = mount(request);const interaction = userEvent.setup();
  const dialog = await openForm(kind,interaction);
  await interaction.click(within(dialog).getByRole('button',{name:submitLabel(kind)}));
  await waitFor(() => expect(screen.queryByRole('dialog',{name:kind === 'new_venue' ? 'Add Venue' : kind === 'edit_venue' ? 'Edit Venue' : kind === 'new_table' ? 'Add Table' : 'Edit Table'})).toBeNull());
  const expected = {
    new_venue:['/venues/',{method:'POST',body:{venue_name:'Created Hall',address:'Created address',capacity:40}}],
    edit_venue:['/venues/1',{method:'PUT',body:{venue_name:'Renamed Hall',address:'First address',capacity:30}}],
    new_table:['/venues/1/tables',{method:'POST',body:{table_no:2,section:3,seats:6}}],
    edit_table:['/venues/1/tables/1',{method:'PUT',body:{section:3,seats:6}}],
  }[kind];
  expect(request).toHaveBeenCalledWith(...expected);
  if (kind === 'new_venue') expect(saved.venues.at(-1).venue_id).toBe(83);
  else {
    const modal = screen.getByRole('dialog',{name:'Venue Profile'});
    if (kind === 'edit_venue') expect(within(modal).getByRole('cell',{name:'Existing Event'})).toBeTruthy();
    else expect(within(modal).getByRole('row',{name:new RegExp(`Table ${kind === 'new_table' ? 2 : 1} Section 3 6`)})).toBeTruthy();
  }
  expect(saved.tables.find(table => table.venue_id === 2).seats).toBe(8);
  view.unmount();mount(request);
  if (kind.endsWith('venue')) {
    await screen.findByRole('heading',{name:kind === 'new_venue' ? 'Created Hall' : 'Renamed Hall'});
  } else {
    const modal = await profile(interaction);
    expect(within(modal).getByRole('row',{name:new RegExp(`Table ${kind === 'new_table' ? 2 : 1} Section 3 6`)})).toBeTruthy();
  }
});

it.each(kinds)('retains %s form inputs and does not invent a save when the API rejects it',async kind => {
  const {request:normal,saved} = api();
  const before = structuredClone(saved);
  const request = vi.fn((path,options) => options?.method ? Promise.reject(new Error('Capacity or reservation restriction')) : normal(path,options));
  mount(request);const interaction = userEvent.setup();
  const dialog = await openForm(kind,interaction);
  await interaction.click(within(dialog).getByRole('button',{name:submitLabel(kind)}));
  expect((await within(dialog).findByRole('alert')).textContent).toContain('Capacity or reservation restriction');
  expect(within(dialog).getByRole('button',{name:submitLabel(kind)}).disabled).toBe(false);
  expect(within(dialog).getByLabelText(kind.endsWith('venue') ? /Maximum Capacity/ : /Seating Capacity/).value).toBe(kind === 'new_venue' ? '40' : kind === 'edit_venue' ? '30' : '6');
  expect(saved).toEqual(before);
});

it.each(kinds)('prevents duplicate %s saves and closing while pending',async kind => {
  const {request:normal} = api();let finish;
  const request = vi.fn((path,options) => options?.method ? new Promise(resolve => { finish=async () => resolve(await normal(path,options)); }) : normal(path,options));
  mount(request);const interaction = userEvent.setup();
  const dialog = await openForm(kind,interaction);
  await interaction.dblClick(within(dialog).getByRole('button',{name:submitLabel(kind)}));
  expect(request.mock.calls.filter(([,options]) => options?.method)).toHaveLength(1);
  expect(within(dialog).getByRole('button',{name:'Cancel'}).disabled).toBe(true);
  await interaction.click(within(dialog).getByRole('button',{name:'Close modal'}));
  expect(dialog.open).toBe(true);
  await finish();
  await waitFor(() => expect(document.body.contains(dialog)).toBe(false));
});

it('supports an empty real directory and its existing Add Venue action',async () => {
  const {request} = api([]);mount(request);const interaction = userEvent.setup();
  await screen.findByText('No venues found');
  await interaction.click(screen.getAllByRole('button',{name:'Add Venue'}).at(-1));
  expect(screen.getByRole('dialog',{name:'Add Venue'})).toBeTruthy();
});

it('displays unknown legacy capacity and seats as unavailable and keeps edit inputs blank',async () => {
  const {request:normal} = api();
  const request = vi.fn(path => path === '/venues/' ? Promise.resolve([{venue_id:1,venue_name:'Legacy Hall',address:null,capacity:null}])
    : path === '/venues/1/tables' ? Promise.resolve([{venue_id:1,table_no:1,section:null,seats:null}]) : normal(path));
  mount(request);const interaction = userEvent.setup();
  const modal = await profile(interaction,'Legacy Hall');
  expect(within(modal).getAllByText('—').length).toBeGreaterThan(0);
  await interaction.click(within(modal).getByRole('button',{name:'Edit table 1'}));
  const form = screen.getByRole('dialog',{name:'Edit Table'});
  expect(within(form).getByLabelText(/Seating Capacity/).value).toBe('');
  expect(within(form).getByLabelText(/Section/).value).toBe('');
});

it('does not enable create or edit actions for a non-manager',async () => {
  const {request} = api();mount(request,{roles:['promoter']});const interaction = userEvent.setup();
  const modal = await profile(interaction);
  expect(screen.queryByRole('button',{name:'Add Venue'})).toBeNull();
  expect(within(modal).getByRole('button',{name:'Edit Venue'}).disabled).toBe(true);
  expect(within(modal).getByRole('button',{name:'Add Table'}).disabled).toBe(true);
  expect(within(modal).getByRole('button',{name:'Edit table 1'}).disabled).toBe(true);
});

it('does not display fabricated saves for invalid saved identity responses',async () => {
  const {request:normal,saved} = api();
  const request = vi.fn((path,options) => options?.method === 'PUT' ? Promise.resolve({venue_id:99,venue_name:'Wrong',address:'Wrong',capacity:20}) : normal(path,options));
  mount(request);const interaction = userEvent.setup();
  const form = await openForm('edit_venue',interaction);
  await interaction.click(within(form).getByRole('button',{name:'Save Changes'}));
  expect((await within(form).findByRole('alert')).textContent).toContain('invalid saved venue');
  expect(saved.venues[0].venue_name).toBe('Hall One');
});
