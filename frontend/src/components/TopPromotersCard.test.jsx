import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import TopPromotersCard from './TopPromotersCard';

const alice = {promoter_id:3,person_id:13,name:'Alice Alpha',alias:null,email:'alice@example.com',phone:null,registrations:3,arrivals:2,attendance:5,conversion_rate:66.7};
const bob = {promoter_id:4,person_id:14,name:'Bob Beta',alias:null,email:'bob@example.com',phone:null,registrations:7,arrivals:1,attendance:4,conversion_rate:14.3};
const manager = {person_id:10,roles:['promoter','manager'],promoterID:4};
afterEach(() => vi.restoreAllMocks());

function view(request,user=manager) {
  return <MemoryRouter><AuthContext.Provider value={{user,request}}><TopPromotersCard /></AuthContext.Provider></MemoryRouter>;
}

it('shows the actual manager leaderboard and switches between arrivals and registrations', async () => {
  const request = vi.fn().mockResolvedValue([bob,alice]);
  const interaction = userEvent.setup();
  render(view(request));
  await screen.findByRole('heading',{name:'Alice Alpha'});
  expect(request).toHaveBeenCalledWith('/analytics/promoters');
  expect(screen.getAllByRole('heading',{level:3})[0].textContent).toBe('Alice Alpha');
  expect(screen.getByRole('link',{name:'View all promoters'}).getAttribute('href')).toBe('/promoters');
  await interaction.selectOptions(screen.getByLabelText('Rank promoters by'),'registrations');
  expect(screen.getAllByRole('heading',{level:3})[0].textContent).toBe('Bob Beta');
  expect(screen.queryByText('Alex Jones')).toBeNull();
});

it('shows promoters only their own performance and never labels them global number one', async () => {
  const request = vi.fn().mockResolvedValue(bob);
  const interaction = userEvent.setup();
  render(view(request,{person_id:14,roles:['promoter'],promoterID:4}));
  await screen.findByRole('heading',{name:'Bob Beta'});
  expect(screen.getByRole('heading',{name:'Your Performance'})).toBeTruthy();
  expect(request).toHaveBeenCalledWith('/analytics/promoters/me');
  expect(request).not.toHaveBeenCalledWith('/analytics/promoters');
  expect(screen.queryByText('Alice Alpha')).toBeNull();
  expect(screen.queryByText('01')).toBeNull();
  expect(screen.getByText('YOU')).toBeTruthy();
  expect(screen.getByRole('link',{name:'View your guestlist'}).getAttribute('href')).toBe('/guestlists');
  expect(screen.queryByRole('link',{name:'View all promoters'})).toBeNull();
  await interaction.selectOptions(screen.getByLabelText('Performance metric'),'registrations');
  expect(screen.getByText('7 registrations')).toBeTruthy();
});

it('hides previously loaded peer data immediately when the signed-in scope changes', async () => {
  let finishOwn;
  const request = vi.fn(path => path === '/analytics/promoters' ? Promise.resolve([alice,bob]) : new Promise(resolve => {finishOwn=resolve;}));
  const {rerender} = render(view(request));
  await screen.findByRole('heading',{name:'Alice Alpha'});
  rerender(view(request,{person_id:14,roles:['promoter'],promoterID:4}));
  expect(screen.queryByRole('heading',{name:'Alice Alpha'})).toBeNull();
  await waitFor(() => expect(request).toHaveBeenCalledWith('/analytics/promoters/me'));
  finishOwn(bob);
  await screen.findByRole('heading',{name:'Bob Beta'});
  expect(screen.queryByRole('heading',{name:'Alice Alpha'})).toBeNull();
});

it('handles failed card requests with retry and no demo fallback', async () => {
  const request = vi.fn().mockRejectedValueOnce(new Error('Performance unavailable')).mockResolvedValue([alice]);
  const interaction = userEvent.setup();
  render(view(request));
  expect((await screen.findByRole('alert')).textContent).toContain('Performance unavailable');
  expect(screen.queryByText('Alex Jones')).toBeNull();
  await interaction.click(screen.getByRole('button',{name:'Retry'}));
  await screen.findByRole('heading',{name:'Alice Alpha'});
});

it('shows empty real rankings without fake bars or names', async () => {
  render(view(vi.fn().mockResolvedValue([])));
  await screen.findByText('No promoters available.');
  expect(screen.queryByRole('heading',{level:3})).toBeNull();
});

it('limits the manager dashboard card to five real ranked promoters', async () => {
  const rows = Array.from({length:6},(_,index)=>({...alice,promoter_id:index+1,name:`Promoter ${index+1}`,registrations:6,arrivals:6-index,attendance:6-index,conversion_rate:(6-index)/6*100}));
  render(view(vi.fn().mockResolvedValue(rows)));
  await screen.findByRole('heading',{name:'Promoter 1'});
  expect(screen.getAllByRole('heading',{level:3})).toHaveLength(5);
  expect(screen.queryByRole('heading',{name:'Promoter 6'})).toBeNull();
});
