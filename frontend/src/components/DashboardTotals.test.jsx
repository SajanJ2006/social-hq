import { expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthContext } from '../context/AuthContext';
import DashboardTotals from './DashboardTotals';

function mount(request,user = {roles:['manager'],person_id:1}) {
  return render(<AuthContext.Provider value={{request,user}}><DashboardTotals /></AuthContext.Provider>);
}
function value(title) { return screen.getByText(title).closest('.stat-card').querySelector('.stat-card-value').textContent; }
it('loads actual available totals and does not mislabel total events as upcoming',async () => {
  const request=vi.fn().mockResolvedValue({total_guests:0,total_promoters:7,total_venues:2,total_events:99,total_upcoming_events:5});
  mount(request);
  await waitFor(() => expect(value('Total Promoters')).toBe('7'));
  expect(value('Total Guests')).toBe('0');expect(value('Total Venues')).toBe('2');
  expect(value('Upcoming Events')).toBe('5');
  expect(request).toHaveBeenCalledWith('/analytics/overview');
});
it('shows errors and retries without fake figures',async () => {
  const request=vi.fn().mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValue({total_guests:2,total_promoters:3,total_venues:4,total_upcoming_events:0});
  mount(request);
  expect((await screen.findByRole('alert')).textContent).toContain('Unavailable');
  expect(value('Total Guests')).toBe('—');
  await userEvent.setup().click(screen.getByRole('button',{name:'Retry totals'}));
  await waitFor(() => expect(value('Total Guests')).toBe('2'));
});
it('loads the approved global count cards for promoters and discards previous-account data',async () => {
  let finish;
  const request=vi.fn().mockResolvedValueOnce({total_guests:2,total_promoters:3,total_venues:4,total_upcoming_events:1})
    .mockImplementationOnce(() => new Promise(resolve => {finish=resolve;}));
  const view=mount(request);
  await waitFor(() => expect(value('Total Guests')).toBe('2'));
  view.rerender(<AuthContext.Provider value={{request,user:{roles:['promoter'],person_id:2}}}><DashboardTotals /></AuthContext.Provider>);
  expect(value('Total Guests')).toBe('—');
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  finish({total_guests:4,total_promoters:3,total_venues:4,total_upcoming_events:0});
  await waitFor(() => expect(value('Total Guests')).toBe('4'));
});
it('does not load dashboard totals for door-only accounts',() => {
  const request=vi.fn();mount(request,{roles:['door_staff'],person_id:3});
  expect(request).not.toHaveBeenCalled();expect(value('Total Guests')).toBe('—');
});
it('rejects malformed totals instead of rendering fabricated numbers',async () => {
  mount(vi.fn().mockResolvedValue({total_guests:-1,total_promoters:3,total_venues:4,total_upcoming_events:0}));
  expect((await screen.findByRole('alert')).textContent).toContain('invalid overview totals');
  expect(value('Total Guests')).toBe('—');
});
