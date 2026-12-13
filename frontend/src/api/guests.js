import { ApiError } from './client';

function toGuest(data) {
  const person = data?.person;
  if (!Number.isInteger(person?.person_id) || person.person_id <= 0 ||
      !['fname', 'lname', 'email', 'phone'].every(key => person[key] === null || typeof person[key] === 'string') ||
      !(data.birthday === null || typeof data.birthday === 'string') ||
      !(data.notes === null || typeof data.notes === 'string')) {
    throw new ApiError('The server returned an invalid guest profile.');
  }
  // Keep the existing API contract and Sajan's flat presentation fields.
  return { ...person, birthday: data.birthday, notes: data.notes };
}

export async function loadGuests(request) {
  const data = await request('/guests/');
  if (!Array.isArray(data)) throw new ApiError('The server returned an invalid guest list.');
  return data.map(toGuest);
}

export async function createGuest(request, data) {
  return toGuest(await request('/guests/', { method: 'POST', body: data }));
}

export async function updateGuest(request, person_id, data) {
  return toGuest(await request(`/guests/${person_id}`, { method: 'PUT', body: data }));
}
