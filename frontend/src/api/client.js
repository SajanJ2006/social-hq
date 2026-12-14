const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      let message = 'The server could not complete the request. Please try again later.';
      if (response.status < 500 && typeof data?.detail === 'string') message = data.detail;
      else if (response.status === 422) {
        message = path === '/auth/login' ? 'Please check your email and password.'
          : path.endsWith('/arrive') ? 'Please enter a valid whole-number group size.'
          : (path.startsWith('/guestlist') || path.endsWith('/guestlist')) ? 'Please check the guest contact details, event, promoter, and registration status.'
          : path.startsWith('/promoters') ? 'Please check the promoter name, alias, email and phone number.'
          : path.startsWith('/staff') ? 'Please check the staff name, email, phone number, role, venue and hire date.'
          : path.startsWith('/venues') ? 'Please check the venue name, address, capacity, table number, section and seats. Use positive whole numbers.'
          : path.startsWith('/guests') ? 'Please check the guest fields: names, phone number, email, birthday, and notes.'
          : 'Please check the event fields. Use a valid name, date, start time, event type, venue, ADMIN, and status.';
      }
      else if (response.status === 404) message = path === '/auth/login' ? 'The sign-in endpoint is not available. Check the backend address.' : 'The requested resource is not available. Reload the page or check the backend address.';
      else if (response.status === 502 || response.status === 503 || response.status === 504) message = 'The backend is unavailable. Check that the API server is running and reachable.';
      throw new ApiError(message, response.status);
    }
    if (data === null) throw new ApiError('The server returned an unexpected response. Check the backend address.');
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(error.name === 'AbortError'
      ? 'The request timed out. Check your connection and try again.'
      : 'Could not reach the backend. Check your connection and the API server address.');
  } finally {
    clearTimeout(timeout);
  }
}
