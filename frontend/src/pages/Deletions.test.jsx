import { expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthContext } from '../context/AuthContext';
import Events from './Events';
import Guests from './Guests';
import Promoters from './Promoters';
import Staff from './Staff';
import Venues from './Venues';

const cases = [
  ['event', Events, '/events/7', 'Delete Event', 'Delete Event'],
  ['guest', Guests, '/guests/101', 'Delete Guest Profile', 'Delete Guest'],
  ['promoter', Promoters, '/promoters/3', 'Delete Promoter', 'Delete Promoter'],
  ['staff', Staff, '/staff/4', 'Delete Staff Member', 'Delete Staff'],
  ['venue', Venues, '/venues/1', 'Delete Venue', 'Delete Venue'],
  ['table', Venues, '/venues/1/tables/1', 'Delete VIP Table', 'Delete Table'],
];
function api(kind) {
  const rows = {
    events: kind === 'event' ? [{Event_id:7,Event_name:'Stored Event',Event_date:'2026-12-20',Event_type:1,Staff_id:3,Venue_id:1,Start_time:'22:00:00',status:1}] : [],
    guests:[{person:{person_id:101,fname:'Stored',lname:'Guest',email:null,phone:'4035550101'},birthday:null,notes:null}],
    promoters:[{promoter_id:3,person_id:30,name:'Stored Promoter',alias:null,email:null,phone:null,registrations:0,arrivals:0,attendance:0,conversion_rate:0}],
    staff: kind === 'staff' ? [{staff_id:4,person_id:40,fname:'Stored',lname:'Staff',phone:null,email:null,hire_date:null,venue_id:1,roles:['door_staff']}] : [],
    venues:[{venue_id:1,venue_name:'Real Venue',address:'Real Address',capacity:100}],
    tables: kind === 'table' ? [{venue_id:1,table_no:1,seats:4,section:1}] : [],
  };
  const request = vi.fn(async (path, options = {}) => {
    if (options.method === 'DELETE') {
      const key = {event:'events',guest:'guests',promoter:'promoters',staff:'staff',venue:'venues',table:'tables'}[kind];
      rows[key] = [];
      return {message:'Deleted'};
    }
    if (path === '/analytics/events') return rows.events.map(row => ({...row,registrations:0,arrivals:0}));
    const metrics=rows.guests.map(row => ({person_id:row.person.person_id,registrations:0,arrivals:0,conversion_rate:0,category:'New Guest'}));
    if (path === '/analytics/guests') return {summary:{total_guests:metrics.length,attended_guests:0,returning_guests:0},guests:metrics};
    if (path.startsWith('/analytics/guests/')) return {...metrics[0],history:[]};
    const key = {'/events/':'events','/guests/':'guests','/venues/':'venues','/staff/':'staff','/analytics/promoters':'promoters','/venues/1/tables':'tables'}[path];
    if (key) return structuredClone(rows[key]);
    if (path === '/analytics/promoters/3') return {...rows.promoters[0],events:[]};
    throw new Error(`Unexpected request ${path}`);
  });
  return {request,rows};
}
function mount(Component, request, user = {roles:['manager'],personID:1,staffID:3}) {
  return render(<AuthContext.Provider value={{user,request}}><Component /></AuthContext.Provider>);
}
async function openDeletion(kind, interaction) {
  if (kind === 'event') await interaction.click(await screen.findByRole('button',{name:'Delete Stored Event'}));
  if (kind === 'guest') {
    await interaction.click(await screen.findByRole('button',{name:/Stored Guest/}));
    await screen.findByText('No registration history');
    await interaction.click(screen.getByRole('button',{name:'Delete Guest'}));
  }
  if (kind === 'promoter') {
    await interaction.click(await screen.findByRole('button',{name:"View Stored Promoter's profile"}));
    await interaction.click(screen.getByRole('button',{name:'Delete Promoter'}));
  }
  if (kind === 'staff') {
    await interaction.click(await screen.findByRole('button',{name:"View Stored's profile"}));
    expect(within(screen.getByRole('dialog',{name:'Staff Profile'})).getByText('Not set')).toBeTruthy();
    await interaction.click(screen.getByRole('button',{name:'Delete Staff'}));
  }
  if (['venue','table'].includes(kind)) {
    await interaction.click(await screen.findByRole('button',{name:/Real Venue/}));
    await interaction.click(screen.getByRole('button',{name:kind === 'venue' ? 'Delete Venue' : 'Delete table 1'}));
  }
}

it.each(cases)('connects the existing %s delete control and persists removal after remount', async (kind, Component, path, title, label) => {
  const {request,rows} = api(kind);
  const view = mount(Component,request);
  const interaction = userEvent.setup();
  await openDeletion(kind,interaction);
  const dialog = screen.getByRole('dialog',{name:title});
  expect(request.mock.calls.some(([,options]) => options?.method === 'DELETE')).toBe(false);
  await interaction.click(within(dialog).getByRole('button',{name:label}));
  await waitFor(() => expect(screen.queryByRole('dialog',{name:title})).toBeNull());
  expect(request).toHaveBeenCalledWith(path,{method:'DELETE'});
  expect(rows[{event:'events',guest:'guests',promoter:'promoters',staff:'staff',venue:'venues',table:'tables'}[kind]]).toEqual([]);
  view.unmount();
  mount(Component,request);
  const empty = {event:'No events found',guest:'No guests found',promoter:'No promoters found',staff:'No staff members found',venue:'No venues found'}[kind];
  if (empty) await screen.findByText(empty);
  else {
    await interaction.click(await screen.findByRole('button',{name:/Real Venue/}));
    expect(screen.getByText('No tables configured')).toBeTruthy();
  }
});

it.each(cases)('keeps %s records when the server refuses deletion and displays the reason', async (kind, Component, path, title, label) => {
  const normal = api(kind).request;
  const request = vi.fn((url,options) => options?.method === 'DELETE' ? Promise.reject(new Error('Linked records prevent deletion')) : normal(url,options));
  mount(Component,request);
  const interaction = userEvent.setup();
  await openDeletion(kind,interaction);
  const dialog = screen.getByRole('dialog',{name:title});
  await interaction.click(within(dialog).getByRole('button',{name:label}));
  expect((await within(dialog).findByRole('alert')).textContent).toContain('Linked records');
  expect(request).toHaveBeenCalledWith(path,{method:'DELETE'});
  expect(within(dialog).getByRole('button',{name:label}).disabled).toBe(false);
  await interaction.click(within(dialog).getByRole('button',{name:'Cancel'}));
  await openDeletion(kind,interaction);
  expect(screen.getByRole('dialog',{name:title})).toBeTruthy();
});

it('blocks duplicate submissions and closing while a deletion is pending', async () => {
  const normal = api('event').request;
  let finish;
  const request = vi.fn((path,options) => options?.method === 'DELETE' ? new Promise(resolve => { finish=resolve; }) : normal(path,options));
  mount(Events,request);
  const interaction = userEvent.setup();
  await openDeletion('event',interaction);
  const dialog = screen.getByRole('dialog',{name:'Delete Event'});
  await interaction.dblClick(within(dialog).getByRole('button',{name:'Delete Event'}));
  expect(request.mock.calls.filter(([,options]) => options?.method === 'DELETE')).toHaveLength(1);
  expect(within(dialog).getByRole('button',{name:'Cancel'}).disabled).toBe(true);
  await interaction.click(within(dialog).getByRole('button',{name:'Close modal'}));
  expect(screen.getByRole('dialog',{name:'Delete Event'})).toBeTruthy();
  finish({message:'Deleted'});
  await waitFor(() => expect(screen.queryByRole('dialog',{name:'Delete Event'})).toBeNull());
});

it('never deletes after cancelling confirmation', async () => {
  const {request} = api('event');
  mount(Events,request);
  const interaction = userEvent.setup();
  await openDeletion('event',interaction);
  await interaction.click(within(screen.getByRole('dialog',{name:'Delete Event'})).getByRole('button',{name:'Cancel'}));
  expect(request.mock.calls.some(([,options]) => options?.method === 'DELETE')).toBe(false);
  expect(screen.getByRole('button',{name:'Delete Stored Event'})).toBeTruthy();
});

it('keeps promoters from seeing event delete controls', async () => {
  const {request} = api('event');
  mount(Events,request,{roles:['promoter']});
  await screen.findByRole('cell',{name:/Stored Event/});
  expect(screen.queryByRole('button',{name:'Delete Stored Event'})).toBeNull();
});

it('shows staff and venue load errors with retry and no fake directory entries', async () => {
  const request = vi.fn().mockRejectedValue(new Error('API offline'));
  const view = mount(Staff,request);
  expect((await screen.findByRole('alert')).textContent).toContain('API offline');
  expect(screen.queryByRole('button',{name:/View .*profile/})).toBeNull();
  view.unmount();
  mount(Venues,request);
  expect((await screen.findByRole('alert')).textContent).toContain('API offline');
  expect(screen.queryByRole('button',{name:/Manage Venue/})).toBeNull();
});
