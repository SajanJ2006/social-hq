import { expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthContext } from '../context/AuthContext';
import Staff from './Staff';

const existing = {staff_id:4,person_id:14,fname:'Stored',lname:'Staff',email:'stored@example.com',phone:'4035550100',hire_date:'2026-01-02',venue_id:1,roles:['door_staff']};
const venues = [{venue_id:1,venue_name:'First Hall',address:'First address',capacity:100},{venue_id:2,venue_name:'Second Hall',address:'Second address',capacity:200}];
function api(initial = [existing], availableVenues = venues) {
  let saved = structuredClone(initial);
  const request = vi.fn(async (path,options = {}) => {
    if (path === '/venues/') return structuredClone(availableVenues);
    if (path === '/staff/' && !options.method) return structuredClone(saved);
    if (options.method === 'POST') {
      const {role,password: _password,...fields} = options.body;
      void _password;
      const row = {staff_id:87,person_id:187,roles:[role],...fields};
      saved.push(row);return structuredClone(row);
    }
    if (options.method === 'PUT') {
      const id = Number(path.split('/').at(-1));
      const old = saved.find(member => member.staff_id === id);
      const {role,password: _password,...fields} = options.body;
      void _password;
      const row = {...old,...fields,roles:[role]};
      saved = saved.map(member => member.staff_id === id ? row : member);return structuredClone(row);
    }
    throw new Error(`Unexpected request ${path}`);
  });
  return request;
}
function mount(request,user = {roles:['manager'],person_id:1}) {
  return render(<AuthContext.Provider value={{user,request}}><Staff /></AuthContext.Provider>);
}
async function profile(interaction) {
  await interaction.click(await screen.findByRole('button',{name:"View Stored's profile"}));
  return screen.getByRole('dialog',{name:'Staff Profile'});
}
async function setInput(dialog,interaction,label,value) {
  const input = within(dialog).getByLabelText(label,{selector:'input'});
  await interaction.clear(input);await interaction.type(input,value);
}
async function openForm(mode,interaction) {
  await screen.findByRole('cell',{name:/Stored Staff/});
  if (mode === 'create') {
    await interaction.click(screen.getByRole('button',{name:'Add Staff',exact:true}));
    const form = screen.getByRole('dialog',{name:'Add Staff Member'});
    await setInput(form,interaction,/First Name/,'New');
    await setInput(form,interaction,/Last Name/,'Employee');
    await setInput(form,interaction,/Email Address/,'new@example.com');
    await setInput(form,interaction,/Phone Number/,'1 (403) 555-0111');
    await interaction.selectOptions(within(form).getByLabelText(/Staff Role/),'manager');
    await interaction.selectOptions(within(form).getByLabelText(/Assigned Venue/),'2');
    await setInput(form,interaction,/Hire Date/,'2026-12-13');
    await setInput(form,interaction,/Password/,'SyntheticStaff123!');
    return form;
  }
  await interaction.click(within(await profile(interaction)).getByRole('button',{name:'Edit Profile'}));
  const form = screen.getByRole('dialog',{name:'Edit Staff Member'});
  await setInput(form,interaction,/First Name/,'Changed');
  await interaction.selectOptions(within(form).getByLabelText(/Staff Role/),'manager');
  await interaction.selectOptions(within(form).getByLabelText(/Assigned Venue/),'2');
  return form;
}
const submitLabel = mode => mode === 'create' ? 'Add Staff' : 'Save Changes';

it.each(['create','edit'])('saves staff %s using server IDs, actual venues and persisted data',async mode => {
  const request=api();const view=mount(request);const interaction=userEvent.setup();
  const form=await openForm(mode,interaction);
  const password=within(form).getByLabelText(/Password/,{selector:'input'});
  const original=password.value;
  expect(password.type).toBe('password');
  await interaction.click(within(form).getByRole('button',{name:'Show Password'}));
  expect(password.type).toBe('text');expect(password.value).toBe(original);
  expect(request.mock.calls.some(([,options]) => options?.method)).toBe(false);
  await interaction.click(within(form).getByRole('button',{name:'Hide Password'}));
  expect(password.type).toBe('password');
  await interaction.click(within(form).getByRole('button',{name:submitLabel(mode)}));
  await waitFor(() => expect(document.body.contains(form)).toBe(false));
  const expected = mode === 'create'
    ? {fname:'New',lname:'Employee',email:'new@example.com',phone:'4035550111',role:'manager',venue_id:2,hire_date:'2026-12-13',password:'SyntheticStaff123!'}
    : {fname:'Changed',lname:'Staff',email:'stored@example.com',phone:'4035550100',role:'manager',venue_id:2,hire_date:'2026-01-02'};
  expect(request).toHaveBeenCalledWith(mode === 'create' ? '/staff/' : '/staff/4',{method:mode === 'create' ? 'POST':'PUT',body:expected});
  if (mode === 'edit') {
    const modal=screen.getByRole('dialog',{name:'Staff Profile'});
    expect(within(modal).getByText('Second Hall')).toBeTruthy();
    expect(within(modal).getByText('ADMIN')).toBeTruthy();
  }
  view.unmount();mount(request);
  await screen.findByRole('cell',{name:mode === 'create' ? /New Employee/ : /Changed Staff/});
});

it.each(['create','edit'])('keeps the %s form open and inputs intact on a server rejection',async mode => {
  const normal=api();
  const request=vi.fn((path,options) => options?.method ? Promise.reject(new Error('Duplicate contact or protected manager role')) : normal(path,options));
  mount(request);const interaction=userEvent.setup();const form=await openForm(mode,interaction);
  await interaction.click(within(form).getByRole('button',{name:submitLabel(mode)}));
  expect((await within(form).findByRole('alert')).textContent).toContain('Duplicate contact');
  expect(within(form).getByLabelText(/First Name/).value).toBe(mode === 'create' ? 'New' : 'Changed');
  expect(within(form).getByRole('button',{name:submitLabel(mode)}).disabled).toBe(false);
  expect(screen.queryByRole('cell',{name:/New Employee|Changed Staff/})).toBeNull();
});

it.each(['create','edit'])('prevents duplicate %s submissions and closing while saving',async mode => {
  const normal=api();let finish;
  const request=vi.fn((path,options) => options?.method ? new Promise(resolve => {finish=async () => resolve(await normal(path,options));}) : normal(path,options));
  mount(request);const interaction=userEvent.setup();const form=await openForm(mode,interaction);
  await interaction.dblClick(within(form).getByRole('button',{name:submitLabel(mode)}));
  expect(request.mock.calls.filter(([,options]) => options?.method)).toHaveLength(1);
  expect(within(form).getByLabelText(/Email Address/).disabled).toBe(true);
  expect(within(form).getByRole('button',{name:'Show Password'}).disabled).toBe(true);
  expect(within(form).getByRole('button',{name:'Cancel'}).disabled).toBe(true);
  await interaction.click(within(form).getByRole('button',{name:'Close modal'}));
  expect(document.body.contains(form)).toBe(true);
  await finish();await waitFor(() => expect(document.body.contains(form)).toBe(false));
});

it('keeps existing search/role/venue filters connected and resets them after creation',async () => {
  const request=api();mount(request);const interaction=userEvent.setup();
  await screen.findByRole('cell',{name:/Stored Staff/});
  await interaction.selectOptions(screen.getByLabelText('Role',{exact:true}),'manager');
  expect(screen.queryByRole('cell',{name:/Stored Staff/})).toBeNull();
  await interaction.click(screen.getByRole('button',{name:'Reset filters'}));
  const form=await openForm('create',interaction);
  await interaction.click(within(form).getByRole('button',{name:'Add Staff'}));
  await screen.findByRole('cell',{name:/New Employee/});
  expect(screen.getByLabelText('Role',{exact:true}).value).toBe('');
});

it('preserves nullable legacy hire/venue fields as blank inputs and shows both staff roles',async () => {
  mount(api([{...existing,roles:['manager','door_staff'],hire_date:null,venue_id:null}]));
  const interaction=userEvent.setup();const modal=await profile(interaction);
  expect(within(modal).getByText('ADMIN / Door Staff')).toBeTruthy();
  expect(within(modal).getByText('Not set')).toBeTruthy();
  await interaction.click(within(modal).getByRole('button',{name:'Edit Profile'}));
  const form=screen.getByRole('dialog',{name:'Edit Staff Member'});
  expect(within(form).getByLabelText(/Hire Date/).value).toBe('');
  expect(within(form).getByLabelText(/Assigned Venue/).value).toBe('');
  expect(within(form).getByLabelText(/Staff Role/).value).toBe('manager');
});

it('requires an actual venue before staff can be created',async () => {
  mount(api([],[]));
  await screen.findByText('Create a venue before adding staff.');
  expect(screen.getByRole('button',{name:'Add Staff'}).disabled).toBe(true);
});

it('does not expose create/edit actions to non-managers',async () => {
  mount(api(),{roles:['promoter']});const interaction=userEvent.setup();
  const modal=await profile(interaction);
  expect(screen.queryByRole('button',{name:'Add Staff'})).toBeNull();
  expect(within(modal).getByRole('button',{name:'Edit Profile'}).disabled).toBe(true);
});

it('retains the form when a saved response changes staff/person identity',async () => {
  const normal=api();const request=vi.fn((path,options) => options?.method ? Promise.resolve({...existing,staff_id:99}) : normal(path,options));
  mount(request);const interaction=userEvent.setup();const form=await openForm('edit',interaction);
  await interaction.click(within(form).getByRole('button',{name:'Save Changes'}));
  expect((await within(form).findByRole('alert')).textContent).toContain('invalid saved staff profile');
});


it('only sends an optional replacement password from Edit Profile, never a stored password',async () => {
  const request=api();mount(request);const interaction=userEvent.setup();
  const form=await openForm('edit',interaction);
  const input=within(form).getByLabelText('New Password');
  expect(input.value).toBe('');expect(input.required).toBe(false);expect(input.type).toBe('password');
  await interaction.type(input,'UpdatedSynthetic123!');
  await interaction.click(within(form).getByRole('button',{name:'Save Changes'}));
  await waitFor(() => expect(document.body.contains(form)).toBe(false));
  const write=request.mock.calls.find(([,options]) => options?.method === 'PUT');
  expect(write[1].body.password).toBe('UpdatedSynthetic123!');
  expect(document.body.textContent).not.toContain('UpdatedSynthetic123!');
});

it('requires a password on create and keeps directory role filtering view-only',async () => {
  const request=api();mount(request);const interaction=userEvent.setup();
  await screen.findByRole('cell',{name:/Stored Staff/});
  await interaction.selectOptions(screen.getByLabelText('Role',{exact:true}),'manager');
  expect(request.mock.calls.some(([,options]) => options?.method)).toBe(false);
  await interaction.click(screen.getByRole('button',{name:'Reset filters'}));
  const form=await openForm('create',interaction);
  const password=within(form).getByLabelText(/Password/,{selector:'input'});
  expect(password.required).toBe(true);expect(password.type).toBe('password');
  await interaction.clear(password);
  await interaction.click(within(form).getByRole('button',{name:'Add Staff'}));
  expect(request.mock.calls.some(([,options]) => options?.method)).toBe(false);
  expect(document.body.contains(form)).toBe(true);
  expect(within(form).queryByRole('option',{name:'Promoter'})).toBeNull();
  expect(within(form).getByRole('option',{name:'ADMIN'})).toBeTruthy();
});
