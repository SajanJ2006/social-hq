import { expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import Dashboard from './Dashboard';

// Keep chart data observable in jsdom, where the CSS-sized chart has no real layout.
vi.mock('recharts',() => ({
  ResponsiveContainer:({children}) => <>{children}</>,
  BarChart:({data}) => <div data-testid="chart-data">{data.map(event => <span key={event.Event_id}>{event.Event_name}</span>)}</div>,
  Bar:() => null, XAxis:() => null,YAxis:() => null,CartesianGrid:() => null,Tooltip:() => null,
}));
const scheduled={Event_id:10,Event_name:'Stored Scheduled',Event_date:'2026-12-20',Event_type:2,status:1,Venue_name:'Stored Venue',Capacity:100,registrations:25,arrivals:0};
const completed=Array.from({length:6},(_,index) => ({...scheduled,Event_id:index+1,Event_name:`Completed ${index+1}`,status:3,Event_date:`2026-12-0${index+1}`,registrations:10,arrivals:index+1}));
const result={next_event:scheduled,scheduled_events:[scheduled],completed_events:completed};
function api(events=result) {
  return vi.fn(path => {
    if(path === '/analytics/dashboard') return Promise.resolve(events);
    if(path === '/analytics/overview') return Promise.resolve({total_guests:7,total_promoters:0,total_venues:1,total_upcoming_events:1});
    if(path === '/analytics/promoters') return Promise.resolve([]);
    if(path === '/analytics/promoters/me') return Promise.resolve({promoter_id:8,person_id:2,name:'Own Promoter',alias:null,email:null,phone:null,registrations:0,arrivals:0,attendance:0,conversion_rate:0});
    throw new Error(`Unexpected request ${path}`);
  });
}
function view(request,user={roles:['manager'],person_id:1}) {
  return <MemoryRouter><AuthContext.Provider value={{user,request}}><Dashboard /></AuthContext.Provider></MemoryRouter>;
}
it('uses stored next-event, venue capacity, scheduled rows and completed-event chart data',async () => {
  const request=api();render(view(request));
  await screen.findByRole('heading',{name:'Stored Scheduled'});
  expect(screen.getByText('25 / 100')).toBeTruthy();expect(screen.getByText('25% of registration target')).toBeTruthy();
  expect(within(screen.getByRole('table')).getByText('Stored Scheduled')).toBeTruthy();
  expect(screen.queryByText('(event.name)')).toBeNull();
  const chart=screen.getByTestId('chart-data');expect(within(chart).getAllByText(/Completed/)).toHaveLength(6);
  const summary=screen.getByText('Total Registrations').closest('.analytics-stat');expect(summary.textContent).toContain('60');
  await userEvent.setup().selectOptions(screen.getByLabelText('Completed event range'), '2');
  expect(within(screen.getByTestId('chart-data')).getAllByText(/Completed/)).toHaveLength(2);
  expect(summary.textContent).toContain('20');
  expect(screen.getByText('Total Arrivals').closest('.analytics-stat').textContent).toContain('11');
  await userEvent.setup().selectOptions(screen.getByLabelText('Completed event range'), '4');
  expect(within(screen.getByTestId('chart-data')).getAllByText(/Completed/)).toHaveLength(4);
});
it('shows real empty states and does not fabricate a capacity for legacy events',async () => {
  const request=api({...result,next_event:{...scheduled,Capacity:null},scheduled_events:[{...scheduled,Capacity:null}],completed_events:[]});
  render(view(request));
  await screen.findByRole('heading',{name:'Stored Scheduled'});
  expect(screen.getByText('25 / —')).toBeTruthy();expect(screen.getByText('Venue capacity not set')).toBeTruthy();
  expect(screen.getByText('No completed events')).toBeTruthy();expect(screen.queryByTestId('chart-data')).toBeNull();
});
it('shows empty database states without mock events',async () => {
  render(view(api({next_event:null,scheduled_events:[],completed_events:[]})));
  await screen.findByText('No scheduled events');expect(screen.getByText('No upcoming events')).toBeTruthy();
  expect(screen.getByText('No completed events')).toBeTruthy();
});
it('retries failed reads and hides previous-account event metrics immediately',async () => {
  const normal=api();let finishOwn;let attempt=0;
  const request=vi.fn(path => {
    if(path !== '/analytics/dashboard') return normal(path);
    attempt++;
    if(attempt === 1) return Promise.reject(new Error('Events unavailable'));
    if(attempt === 2) return Promise.resolve(result);
    return new Promise(resolve => {finishOwn=resolve;});
  });
  const rendered=render(view(request));
  expect((await screen.findByRole('alert')).textContent).toContain('Events unavailable');
  expect(screen.queryByRole('heading',{name:'Stored Scheduled'})).toBeNull();
  await userEvent.setup().click(screen.getByRole('button',{name:'Retry events'}));
  await screen.findByRole('heading',{name:'Stored Scheduled'});
  rendered.rerender(view(request,{roles:['promoter'],person_id:2,promoterID:8}));
  expect(screen.queryByRole('heading',{name:'Stored Scheduled'})).toBeNull();
  await waitFor(() => expect(attempt).toBe(3));
  finishOwn({...result,next_event:{...scheduled,registrations:1},scheduled_events:[{...scheduled,registrations:1}],completed_events:[]});
  await screen.findByText('1 / 100');
  expect(request).toHaveBeenCalledWith('/analytics/promoters/me');
  expect(screen.queryByTestId('chart-data')).toBeNull();
});
it('rejects mismatched next-event data instead of displaying inconsistent totals',async () => {
  render(view(api({...result,next_event:{...scheduled,Event_id:999}})));
  expect((await screen.findByRole('alert')).textContent).toContain('inconsistent next event');
  expect(screen.queryByRole('heading',{name:'Stored Scheduled'})).toBeNull();
});
