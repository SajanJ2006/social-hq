import { afterEach, describe, expect, it, vi } from 'vitest';
import { signIn, toUser } from './auth';
import { apiRequest } from './client';

const account = { person_id: 7, name: 'Jane Manager', email: 'jane@example.com', roles: ['manager'], staff_id: 3, promoter_id: null, access_token: 'test-token', token_type: 'bearer' };
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

function respond(body, status = 200) {
  const fetch = vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('API sign-in contract', () => {
  it('posts trimmed email and unchanged password, without credentials in the URL', async () => {
    const fetch = respond(account);
    const result = await signIn('  jane@example.com  ', ' password ');
    expect(fetch.mock.calls[0][0]).toBe('/api/auth/login');
    expect(fetch.mock.calls[0][1]).toMatchObject({ method: 'POST', body: JSON.stringify({ email: 'jane@example.com', password: ' password ' }) });
    expect(fetch.mock.calls[0][1].headers.Authorization).toBeUndefined();
    expect(result).toMatchObject({ token: 'test-token', user: { id: 7, roles: ['manager'], role: 'manager' } });
    expect(result.user.access_token).toBeUndefined();
  });

  it.each([[401, 'Incorrect email or password'], [403, 'Account is disabled']])('preserves the backend rejection for HTTP %i', async (status, detail) => {
    respond({ detail }, status);
    await expect(signIn('jane@example.com', 'bad')).rejects.toMatchObject({ status, message: detail });
  });

  it('handles validation errors without printing raw issue objects', async () => {
    respond({ detail: [{ loc: ['body', 'email'], msg: 'required' }] }, 422);
    await expect(signIn('', '')).rejects.toThrow('Please check your email and password.');
  });

  it('reports unavailable backends without showing HTML', async () => {
    respond(null, 502);
    await expect(signIn('jane@example.com', 'password')).rejects.toThrow('backend is unavailable');
  });

  it('rejects HTML fallback responses instead of authenticating', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => { throw new SyntaxError(); } }));
    await expect(signIn('jane@example.com', 'password')).rejects.toThrow('unexpected response');
  });

  it.each([{ ...account, access_token: null }, { ...account, roles: [] }, { ...account, roles: 'manager' }, { ...account, person_id: null }])('rejects invalid login responses', async body => {
    respond(body);
    await expect(signIn('jane@example.com', 'password')).rejects.toThrow();
  });

  it('keeps multiple roles and uses manager as the presentation role', () => {
    expect(toUser({ ...account, roles: ['door_staff', 'manager'] })).toMatchObject({ role: 'manager', roles: ['door_staff', 'manager'] });
  });

  it('attaches the bearer token to protected requests', async () => {
    const fetch = respond(account);
    await apiRequest('/auth/me', { token: 'test-token' });
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer test-token');
  });

  it('reports a network failure and does not retry credentials', async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetch);
    await expect(signIn('jane@example.com', 'password')).rejects.toThrow('Could not reach the backend');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('times out an unresponsive server', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn((_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    })));
    const rejection = expect(signIn('jane@example.com', 'password')).rejects.toThrow('timed out');
    await vi.advanceTimersByTimeAsync(15000);
    await rejection;
  });
});
