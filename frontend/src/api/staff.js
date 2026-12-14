import { ApiError } from './client';
import { staffRows } from './directories';

function savedStaff(data, expected) {
  if (!Number.isInteger(data?.person_id) || data.person_id <= 0 ||
      !Number.isInteger(data?.staff_id) || data.staff_id <= 0 ||
      (expected && (data.staff_id !== expected.staff_id || data.person_id !== expected.person_id)) ||
      !['fname','lname','email','phone','hire_date'].every(key => typeof data[key] === 'string' && data[key].length > 0) ||
      !Number.isInteger(data.venue_id) || data.venue_id <= 0) {
    throw new ApiError('The server returned an invalid saved staff profile. Reload the directory before trying again.');
  }
  return staffRows([data])[0];
}
export async function createStaff(request, data) {
  return savedStaff(await request('/staff/', {method:'POST',body:data}));
}
export async function updateStaff(request, member, data) {
  return savedStaff(await request(`/staff/${member.staff_id}`, {method:'PUT',body:data}), member);
}
