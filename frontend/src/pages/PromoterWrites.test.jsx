import { expect,it,vi } from 'vitest';
import { render,screen,within,waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {AuthContext} from '../context/AuthContext';
import Promoters from './Promoters';
const existing={promoter_id:3,person_id:13,name:'Stored Promoter',alias:'Original',email:'stored@example.com',phone:'4035550101',registrations:4,arrivals:3,attendance:9,conversion_rate:75};
function api() {
 let rows=[{...existing}];
 return vi.fn(async(path,options={}) => {
  if(path === '/analytics/promoters') return structuredClone(rows);
  if(options.method === 'POST') {
   const {password: _password,...fields}=options.body;void _password;
   const row={...fields,promoter_id:55,person_id:155,registrations:0,arrivals:0,attendance:0,conversion_rate:0};
   rows.push(row);return structuredClone(row);
  }
  if(options.method === 'PUT') {
   const {password: _password,...fields}=options.body;void _password;
   const row={...rows[0],...fields};rows[0]=row;return structuredClone(row);
  }
  if(path === '/analytics/promoters/3') return {...rows[0],events:[{Event_id:7,Event_name:'Historical Event',Event_date:'2026-12-01',registrations:4,arrivals:3,attendance:9,conversion_rate:75}]};
  throw new Error('Unexpected request '+path);
 });
}
function mount(request=api(),user={person_id:1,roles:['manager']}) {
 const view=render(<AuthContext.Provider value={{request,user}}><Promoters /></AuthContext.Provider>);
 return {...view,request,interaction:userEvent.setup()};
}
async function form(mode,interaction) {
 await screen.findByRole('cell',{name:/Stored Promoter/});
 if(mode === 'create') await interaction.click(screen.getByRole('button',{name:'Add Promoter'}));
 else {
  await interaction.click(screen.getByRole('button',{name:"View Stored Promoter's profile"}));
  await interaction.click(screen.getByRole('button',{name:'Edit Profile'}));
 }
 const dialog=screen.getByRole('dialog',{name:mode === 'create' ? 'Add Promoter':'Edit Promoter'});
 const name=within(dialog).getByLabelText(/Full Name/);await interaction.clear(name);await interaction.type(name,'Changed Full Name');
 if(mode === 'create') {
  await interaction.type(within(dialog).getByLabelText(/Email Address/),'created@example.com');
  await interaction.type(within(dialog).getByLabelText(/Password/,{selector:'input'}),'promoter-test-only-password');
 }
 return dialog;
}
it.each(['create','edit'])('persists promoter %s with server IDs and retains historical performance',async mode => {
 const {request,interaction,unmount}=mount();const dialog=await form(mode,interaction);
 const password=within(dialog).getByLabelText(/Password/,{selector:'input'});const original=password.value;
 expect(password.type).toBe('password');
 await interaction.click(within(dialog).getByRole('button',{name:'Show Password'}));
 expect(password.type).toBe('text');expect(password.value).toBe(original);
 expect(request.mock.calls.some(([,options])=>options?.method)).toBe(false);
 await interaction.click(within(dialog).getByRole('button',{name:'Hide Password'}));
 expect(password.type).toBe('password');
 await interaction.click(within(dialog).getByRole('button',{name:mode === 'create'?'Add Promoter':'Save Changes'}));
 await waitFor(() => expect(document.body.contains(dialog)).toBe(false));
 const write=request.mock.calls.find(([,options])=>options?.method === (mode === 'create'?'POST':'PUT'));
 expect(write).toEqual([mode === 'create'?'/promoters/':'/promoters/3',{method:mode === 'create'?'POST':'PUT',body:{name:'Changed Full Name',alias:mode === 'create'?'':'Original',email:mode === 'create'?'created@example.com':'stored@example.com',phone:mode === 'create'?'':'4035550101',...(mode === 'create' && {password:'promoter-test-only-password'})}}]);
 if(mode === 'edit') {
  const profile=screen.getByRole('dialog',{name:'Promoter Profile'});
  await within(profile).findByRole('cell',{name:'Historical Event'});
  expect(within(profile).getAllByText('75.0%')).toHaveLength(2);
 }
 unmount();mount(request);await screen.findByRole('cell',{name:/Changed Full Name/});
});
it.each(['create','edit'])('keeps the %s form after a rejected save',async mode => {
 const normal=api();const request=vi.fn((path,options)=>options?.method?Promise.reject(new Error('Contact already exists')):normal(path,options));
 const {interaction}=mount(request);const dialog=await form(mode,interaction);
 await interaction.click(within(dialog).getByRole('button',{name:mode === 'create'?'Add Promoter':'Save Changes'}));
 expect((await within(dialog).findByRole('alert')).textContent).toContain('Contact already exists');
 expect(within(dialog).getByLabelText(/Full Name/).value).toBe('Changed Full Name');
 expect(screen.queryByRole('cell',{name:/Changed Full Name/})).toBeNull();
});
it.each(['create','edit'])('blocks repeated %s saves and dismissal while pending',async mode => {
 const normal=api();let finish;
 const request=vi.fn((path,options)=>options?.method?new Promise(resolve=>{finish=()=>resolve(normal(path,options));}):normal(path,options));
 const {interaction}=mount(request);const dialog=await form(mode,interaction);
 await interaction.dblClick(within(dialog).getByRole('button',{name:mode === 'create'?'Add Promoter':'Save Changes'}));
 expect(request.mock.calls.filter(([,options])=>options?.method)).toHaveLength(1);
 expect(within(dialog).getByLabelText(/Full Name/).disabled).toBe(true);
 expect(within(dialog).getByRole('button',{name:'Show Password'}).disabled).toBe(true);
 expect(within(dialog).getByRole('button',{name:'Cancel'}).disabled).toBe(true);
 await interaction.click(within(dialog).getByRole('button',{name:'Close modal'}));expect(document.body.contains(dialog)).toBe(true);
 finish();await waitFor(()=>expect(document.body.contains(dialog)).toBe(false));
});
it('refuses a saved response that changes promoter/person identity',async()=>{
 const normal=api();const request=vi.fn((path,options)=>options?.method?Promise.resolve({...existing,promoter_id:99}):normal(path,options));
 const {interaction}=mount(request);const dialog=await form('edit',interaction);
 await interaction.click(within(dialog).getByRole('button',{name:'Save Changes'}));
 expect((await within(dialog).findByRole('alert')).textContent).toContain('invalid saved promoter identity');
});
it('discards another accounts directory when the signed-in scope changes',async()=>{
 const request=api();const view=mount(request);
 await screen.findByRole('cell',{name:/Stored Promoter/});
 const pending=vi.fn(()=>new Promise(()=>{}));
 view.rerender(<AuthContext.Provider value={{request:pending,user:{person_id:2,roles:['manager']}}}><Promoters /></AuthContext.Provider>);
 expect(screen.queryByRole('cell',{name:/Stored Promoter/})).toBeNull();
});


it('requires credentials on create and leaves existing password blank and optional on edit',async()=>{
 const {interaction,request}=mount();
 let dialog=await form('create',interaction);
 const email=within(dialog).getByLabelText(/Email Address/);const password=within(dialog).getByLabelText(/Password/,{selector:'input'});
 expect(email.required).toBe(true);expect(password.required).toBe(true);expect(password.type).toBe('password');
 await interaction.clear(password);await interaction.click(within(dialog).getByRole('button',{name:'Add Promoter'}));
 expect(request.mock.calls.some(([,options])=>options?.method)).toBe(false);
 await interaction.click(within(dialog).getByRole('button',{name:'Cancel'}));
 dialog=await form('edit',interaction);
 const replacement=within(dialog).getByLabelText('New Password');
 expect(replacement.value).toBe('');expect(replacement.required).toBe(false);
 await interaction.type(replacement,'replacement-test-password');
 await interaction.click(within(dialog).getByRole('button',{name:'Save Changes'}));
 await waitFor(()=>expect(document.body.contains(dialog)).toBe(false));
 const write=request.mock.calls.find(([,options])=>options?.method === 'PUT');
 expect(write[1].body.password).toBe('replacement-test-password');
 expect(document.body.textContent).not.toContain('replacement-test-password');
});
