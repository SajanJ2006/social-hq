import { apiRequest, ApiError } from './client';
import { ROLES } from '../config/permissions';

const roleOrder = [ROLES.MANAGER, ROLES.PROMOTER, ROLES.DOOR_STAFF];

export function toUser(data) {
  if (!Number.isInteger(data?.person_id) || typeof data.name !== 'string' ||
      typeof data.email !== 'string' || !Array.isArray(data.roles) ||
      !data.roles.every(role => typeof role === 'string')) {
    throw new ApiError('The server returned an invalid account response.');
  }
  const role = roleOrder.find(candidate => data.roles.includes(candidate));
  if (!role) throw new ApiError('This account does not have a supported application role.');
  return {
    id: data.person_id,
    person_id: data.person_id,
    name: data.name,
    email: data.email,
    roles: data.roles,
    // Keep the existing presentation fields for Header and Unauthorized.
    // Route/sidebar permissions use every role returned by the backend.
    role,
    promoterID: data.promoter_id ?? null,
    staffID: data.staff_id ?? null,
  };
}

export async function signIn(email, password) {
  const data = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: email.trim(), password },
  });
  if (typeof data.access_token !== 'string' || !data.access_token || data.token_type !== 'bearer') {
    throw new ApiError('The server did not return a valid sign-in token.');
  }
  return { token: data.access_token, user: toUser(data) };
}

export function homePath(user) {
  return user.roles.some(role => [ROLES.MANAGER, ROLES.PROMOTER].includes(role)) ? '/' : '/check-in';
}
