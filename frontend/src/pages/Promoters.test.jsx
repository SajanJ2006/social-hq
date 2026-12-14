import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthContext } from '../context/AuthContext';
import Promoters from './Promoters';

const alice = { promoter_id: 3, person_id: 13, name:'Alice Alpha', alias:'DJ Alpha', email:'alice@example.com',phone:'4035550101',registrations:3,arrivals:2,attendance:5,conversion_rate:66.7 };
const bob = { promoter_id:4,person_id:14,name:'Bob Beta',alias:null,email:'bob@example.com',phone:'4035550102',registrations:1,arrivals:1,attendance:4,conversion_rate:100 };
const zero = { promoter_id:5,person_id:null,name:'No Bookings',alias:'No Bookings',email:null,phone:null,registrations:0,arrivals:0,attendance:0,conversion_rate:0 };
const history = [
  { Event_id:8,Event_name:'Saturday Real',Event_date:'2026-12-19',registrations:1,arrivals:1,attendance:2,conversion_rate:100 },
  { Event_id:7,Event_name:'Friday Real',Event_date:'2026-12-18',registrations:2,arrivals:1,attendance:3,conversion_rate:50 },
];
afterEach(() => vi.restoreAllMocks());

function makeRequest(rows = [bob,zero,alice]) {
  return vi.fn(async path => {
    if (path === '/analytics/promoters') return structuredClone(rows);
    const id = Number(path.split('/').at(-1));
    const promoter = rows.find(row => row.promoter_id === id);
    if (promoter) return structuredClone({ ...promoter,events:id === 3 ? history : [] });
    throw new Error('Unexpected request');
  });
}

function setup(request = makeRequest()) {
  const view = render(<AuthContext.Provider value={{ user:{roles:['manager']},request }}><Promoters /></AuthContext.Provider>);
  return { ...view,request,interaction:userEvent.setup() };
}

function statValue(title) {
  return screen.getByText(title).closest('.stat-card').querySelector('.stat-card-value').textContent;
}

it('loads actual promoter totals, includes zero-booking promoters and never reads mock contexts', async () => {
  const { request } = setup();
  await screen.findByRole('cell',{name:/Alice Alpha/});
  expect(request).toHaveBeenCalledWith('/analytics/promoters');
  expect(screen.queryByText('Alex Jones')).toBeNull();
  expect(screen.getByRole('cell',{name:/No Bookings/})).toBeTruthy();
  expect(statValue('Total Promoters')).toBe('3');
  expect(statValue('Registrations')).toBe('4');
  expect(statValue('Arrivals')).toBe('3');
  expect(statValue('Team Conversion')).toBe('75.0%');
  expect(screen.getByText('9 people admitted')).toBeTruthy();
  const rankRows = screen.getAllByRole('button',{name:/booked.*arrived/});
  expect(rankRows[0].textContent).toContain('Alice Alpha');
  expect(rankRows[1].textContent).toContain('Bob Beta');
});

it('preserves directory searching and sorting using real contact fields and totals', async () => {
  const { interaction } = setup();
  await screen.findByRole('cell',{name:/Alice Alpha/});
  await interaction.type(screen.getByPlaceholderText('Search promoters...'),'bob@example.com');
  expect(screen.getByRole('cell',{name:/Bob Beta/})).toBeTruthy();
  expect(screen.queryByRole('cell',{name:/Alice Alpha/})).toBeNull();
  await interaction.clear(screen.getByPlaceholderText('Search promoters...'));
  await interaction.selectOptions(screen.getByLabelText('Sort By'),'conversion');
  const rows = screen.getAllByRole('row');
  expect(rows[1].textContent).toContain('Bob Beta');
  await interaction.selectOptions(screen.getByLabelText('Sort By'),'name');
  expect(screen.getAllByRole('row')[1].textContent).toContain('Alice Alpha');
});

it('loads promoter profiles and per-event history with the existing table and controls', async () => {
  const { request,interaction } = setup();
  await screen.findByRole('cell',{name:/Alice Alpha/});
  await interaction.click(screen.getByRole('button',{name:"View Alice Alpha's profile"}));
  const dialog = screen.getByRole('dialog',{name:'Promoter Profile'});
  await within(dialog).findByRole('cell',{name:'Saturday Real'});
  expect(request).toHaveBeenCalledWith('/analytics/promoters/3');
  expect(within(dialog).getByText('alice@example.com')).toBeTruthy();
  expect(within(dialog).getByRole('cell',{name:'2026-12-19'})).toBeTruthy();
  const row = within(dialog).getByRole('row',{name:/Saturday Real/});
  expect(within(row).getByRole('cell',{name:'2',exact:true})).toBeTruthy();
  expect(within(row).getByRole('cell',{name:'100.0%',exact:true})).toBeTruthy();
  expect(within(dialog).getByRole('button',{name:'Edit Profile'}).disabled).toBe(false);
  expect(within(dialog).getByRole('button',{name:'Delete Promoter'}).disabled).toBe(false);
  expect(screen.getByRole('button',{name:'Add Promoter'}).disabled).toBe(false);
  expect(request.mock.calls.every(([,options]) => !options?.method)).toBe(true);
});

it('allows selecting the same real profile from the leaderboard', async () => {
  const { request,interaction } = setup();
  await screen.findByRole('cell',{name:/Alice Alpha/});
  await interaction.click(screen.getByRole('button',{name:/01.*Alice Alpha.*booked/}));
  await within(screen.getByRole('dialog',{name:'Promoter Profile'})).findByRole('cell',{name:'Friday Real'});
  expect(request).toHaveBeenCalledWith('/analytics/promoters/3');
});

it('shows unknown attendance as unavailable rather than substituting one person', async () => {
  const normal = makeRequest([{...alice,attendance:null},bob,zero]);
  const request = vi.fn(path => path === '/analytics/promoters/3'
    ? Promise.resolve({...alice,attendance:null,events:[{...history[0],attendance:null,Event_date:null}]}) : normal(path));
  const { interaction } = setup(request);
  await screen.findByRole('cell',{name:/Alice Alpha/});
  expect(screen.getByText('Admitted total unavailable')).toBeTruthy();
  const row = screen.getByRole('row',{name:/Alice Alpha/});
  expect(within(row).getByRole('cell',{name:'—'})).toBeTruthy();
  await interaction.click(screen.getByRole('button',{name:"View Alice Alpha's profile"}));
  const dialog = screen.getByRole('dialog',{name:'Promoter Profile'});
  await within(dialog).findByRole('cell',{name:'Saturday Real'});
  expect(within(dialog).getByRole('cell',{name:'Not set'})).toBeTruthy();
  expect(within(dialog).getByRole('cell',{name:'—'})).toBeTruthy();
});

it('preserves real zero results and handles an empty promoter directory', async () => {
  setup(makeRequest([]));
  await screen.findByText('No promoters found');
  expect(statValue('Total Promoters')).toBe('0');
  expect(statValue('Registrations')).toBe('0');
  expect(statValue('Team Conversion')).toBe('0.0%');
  expect(screen.getByText('0 people admitted')).toBeTruthy();
});

it('reports list loading failures and retries without inventing promoters', async () => {
  const normal = makeRequest();
  const request = vi.fn().mockRejectedValueOnce(new Error('Analytics unavailable')).mockImplementation(normal);
  const { interaction } = setup(request);
  expect((await screen.findByRole('alert')).textContent).toContain('Analytics unavailable');
  expect(statValue('Registrations')).toBe('—');
  expect(screen.queryByText('Alex Jones')).toBeNull();
  await interaction.click(screen.getByRole('button',{name:'Retry'}));
  await screen.findByRole('cell',{name:/Alice Alpha/});
});

it('keeps a profile open for history errors and can retry the read', async () => {
  const normal = makeRequest();
  let failed = false;
  const request = vi.fn(path => {
    if (path === '/analytics/promoters/3' && !failed) { failed = true; return Promise.reject(new Error('History unavailable')); }
    return normal(path);
  });
  const { interaction } = setup(request);
  await screen.findByRole('cell',{name:/Alice Alpha/});
  await interaction.click(screen.getByRole('button',{name:"View Alice Alpha's profile"}));
  const dialog = screen.getByRole('dialog',{name:'Promoter Profile'});
  expect((await within(dialog).findByRole('alert')).textContent).toContain('History unavailable');
  expect(within(dialog).queryByText('No event history')).toBeNull();
  await interaction.click(within(dialog).getByRole('button',{name:'Retry'}));
  await within(dialog).findByRole('cell',{name:'Saturday Real'});
});

it('rejects malformed totals instead of showing fabricated zeros', async () => {
  setup(vi.fn().mockResolvedValue([{...alice,arrivals:99}]));
  expect((await screen.findByRole('alert')).textContent).toContain('invalid promoter performance');
  expect(statValue('Arrivals')).toBe('—');
});

it('does not display another profile when the server returns the wrong ID', async () => {
  const normal = makeRequest();
  const request = vi.fn(path => path === '/analytics/promoters/3' ? Promise.resolve({...bob,events:[]}) : normal(path));
  const { interaction } = setup(request);
  await screen.findByRole('cell',{name:/Alice Alpha/});
  await interaction.click(screen.getByRole('button',{name:"View Alice Alpha's profile"}));
  const dialog = screen.getByRole('dialog',{name:'Promoter Profile'});
  expect((await within(dialog).findByRole('alert')).textContent).toContain('invalid promoter performance history');
  expect(within(dialog).queryByRole('heading',{name:'Bob Beta'})).toBeNull();
  await waitFor(() => expect(within(dialog).queryByRole('status')).toBeNull());
});
