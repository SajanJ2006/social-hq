import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AuthProvider from '../context/AuthProvider';
import { useAuth } from '../context/AuthContext';
import Login from './Login';
import RoleRoute from '../components/RoleRoute';
import Sidebar from '../components/Sidebar';

const account = { person_id: 7, name: 'Jane Manager', email: 'jane@example.com', roles: ['manager'], staff_id: 3, promoter_id: null, access_token: 'test-token', token_type: 'bearer' };
afterEach(() => vi.unstubAllGlobals());
const response = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

function Session() {
  const { user, isAuthenticated, logout, request } = useAuth();
  const location = useLocation();
  const [message, setMessage] = useState('');
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>
    <h1>Signed in as {user.name}</h1>
    <p data-testid="location">{location.pathname}</p>
    <button onClick={logout}>Sign out</button>
    <button onClick={() => request('/auth/me').then(() => setMessage('Verified')).catch(() => {})}>Verify session</button>
    <p>{message}</p>
    <Sidebar isOpen={false} onClose={() => {}} />
  </>;
}

function setup() {
  render(<MemoryRouter initialEntries={['/login']}><AuthProvider><Routes>
    <Route path="/login" element={<Login />} />
    <Route path="/" element={<Session />} />
    <Route path="/check-in" element={<Session />} />
    <Route element={<RoleRoute allowedRoles={['manager']} />}><Route path="/guests" element={<h1>Guest management</h1>} /></Route>
    <Route path="/unauthorized" element={<h1>Access denied</h1>} />
  </Routes></AuthProvider></MemoryRouter>);
  return userEvent.setup();
}

async function enterCredentials(user) {
  await user.type(screen.getByLabelText('Email Address'), 'jane@example.com');
  await user.type(screen.getByLabelText('Password', { exact: true }), 'password');
}

it.each([['manager', '/'], ['promoter', '/'], ['door_staff', '/check-in']])('signs in a %s using the API and routes to %s', async (role, path) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ ...account, roles: [role] })));
  const user = setup();
  await enterCredentials(user);
  await user.click(screen.getByRole('button', { name: 'Sign In' }));
  await screen.findByRole('heading', { name: 'Signed in as Jane Manager' });
  expect(screen.getByTestId('location').textContent).toBe(path);
});

it('keeps the user on sign-in and preserves inputs when the backend rejects credentials', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ detail: 'Incorrect email or password' }, 401)));
  const user = setup();
  await enterCredentials(user);
  await user.click(screen.getByRole('button', { name: 'Sign In' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Incorrect email or password');
  expect(screen.getByLabelText('Email Address').value).toBe('jane@example.com');
  expect(screen.getByLabelText('Password', { exact: true }).value).toBe('password');
  expect(screen.queryByText('Signed in as Jane Manager')).toBeNull();
});

it('disables repeated submissions while waiting for the server', async () => {
  let resolve;
  const fetch = vi.fn().mockReturnValue(new Promise(done => { resolve = done; }));
  vi.stubGlobal('fetch', fetch);
  const user = setup();
  await enterCredentials(user);
  await user.click(screen.getByRole('button', { name: 'Sign In' }));
  expect(screen.getByRole('button', { name: 'Signing in…' }).disabled).toBe(true);
  expect(screen.getByLabelText('Email Address').disabled).toBe(true);
  expect(fetch).toHaveBeenCalledTimes(1);
  resolve(response(account));
  await screen.findByRole('heading', { name: 'Signed in as Jane Manager' });
});

it('does not fall back to demo users when the API is unreachable', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network error')));
  const user = setup();
  await enterCredentials(user);
  await user.click(screen.getByRole('button', { name: 'Sign In' }));
  expect((await screen.findByRole('alert')).textContent).toContain('Could not reach the backend');
  expect(screen.getByRole('button', { name: 'Sign In' }).disabled).toBe(false);
});

it('uses every returned role for sidebar links and route access', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ ...account, roles: ['door_staff', 'manager'] })));
  const user = setup();
  await enterCredentials(user);
  await user.click(screen.getByRole('button', { name: 'Sign In' }));
  await screen.findByRole('heading', { name: 'Signed in as Jane Manager' });
  expect(screen.getByRole('link', { name: 'Check-in' })).toBeTruthy();
  await user.click(screen.getByRole('link', { name: 'Blackbook' }));
  await screen.findByRole('heading', { name: 'Guest management' });
});

it('attaches the login token to protected calls and clears the session on 401', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(response(account)).mockResolvedValueOnce(response({ detail: 'Invalid or expired token' }, 401));
  vi.stubGlobal('fetch', fetch);
  const user = setup();
  await enterCredentials(user);
  await user.click(screen.getByRole('button', { name: 'Sign In' }));
  await screen.findByRole('heading', { name: 'Signed in as Jane Manager' });
  await user.click(screen.getByRole('button', { name: 'Verify session' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Sign In' })).toBeTruthy());
  expect(fetch.mock.calls[1][0]).toBe('/api/auth/me');
  expect(fetch.mock.calls[1][1].headers.Authorization).toBe('Bearer test-token');
});

it('signs out locally and returns to the sign-in page', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(account)));
  const user = setup();
  await enterCredentials(user);
  await user.click(screen.getByRole('button', { name: 'Sign In' }));
  await screen.findByRole('heading', { name: 'Signed in as Jane Manager' });
  await user.click(screen.getByRole('button', { name: 'Sign out' }));
  await screen.findByRole('button', { name: 'Sign In' });
  expect(screen.queryByText('Signed in as Jane Manager')).toBeNull();
});
