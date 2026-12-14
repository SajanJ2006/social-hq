import {expect,it,vi} from 'vitest';
import {render,screen,within,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {AuthContext} from '../context/AuthContext';
import Guests from './Guests';
const people=[{person:{person_id:101,fname:'First',lname:'Guest',email:null,phone:'4035550101'},birthday:null,notes:'Private first note'},
 {person:{person_id:102,fname:'Second',lname:'Guest',email:null,phone:'4035550102'},birthday:null,notes:'Private second note'}];
const metric={person_id:101,registrations:3,arrivals:2,conversion_rate:66.7,category:'Returning'};
const other={person_id:102,registrations:1,arrivals:0,conversion_rate:0,category:'New Guest'};
const booking={entry_id:91,person_id:101,event_id:7,promoter_id:3,status:0,arrived:true,fname:'First',lname:'Guest',phone:'4035550101',date_added:'2026-12-01',guest_name:'First Guest',event_name:'Actual Event',promoter_name:'Actual Promoter',attendance_id:8,group_size:4,check_in_time:'2026-12-01T22:00:00'};
function api() {return vi.fn(async path=>{
 if(path === '/guests/') return structuredClone(people);
 if(path === '/analytics/guests') return {summary:{total_guests:2,attended_guests:1,returning_guests:1},guests:[metric,other]};
 if(path === '/analytics/guests/101') return {...metric,history:[booking]};
 if(path === '/analytics/guests/102') return {...other,history:[]};
 throw new Error('Unexpected '+path);
});}
function mount(request=api()) {
 const result=render(<AuthContext.Provider value={{request,user:{person_id:1,roles:['manager']}}}><Guests /></AuthContext.Provider>);
 return {...result,request,interaction:userEvent.setup()};
}
it('joins per-guest real metrics to cards/list, summary counts and private profile history',async()=>{
 const {interaction,request}=mount();await screen.findByRole('heading',{name:'First Guest'});
 await waitFor(()=>expect(screen.getByText('Attended Guests').closest('.blackbook-stat').textContent).toContain('1'));
 const card=screen.getByRole('button',{name:/First Guest.*Booked/});
 expect(within(card).getByText('66.7%')).toBeTruthy();expect(within(card).getByText('Returning')).toBeTruthy();
 await interaction.click(screen.getByRole('button',{name:'List view'}));
 const row=screen.getByRole('row',{name:/First Guest/});
 expect(within(row).getByRole('cell',{name:'3',exact:true})).toBeTruthy();expect(within(row).getByRole('cell',{name:'2',exact:true})).toBeTruthy();
 expect(within(row).getByRole('cell',{name:'66.7%'})).toBeTruthy();
 await interaction.click(within(row).getByRole('button'));
 const dialog=screen.getByRole('dialog',{name:'Guest Profile'});
 const history=await within(dialog).findByRole('row',{name:/Actual Event/});
 expect(within(history).getByRole('cell',{name:'Actual Promoter'})).toBeTruthy();
 expect(within(history).getByRole('cell',{name:'cancelled'})).toBeTruthy();
 expect(within(dialog).getByText('66.7%')).toBeTruthy(); // Cancelled arrival still counted by server.
 expect(within(dialog).getByRole('button',{name:'Delete Guest'}).disabled).toBe(true);
 expect(within(dialog).queryByText('Private second note')).toBeNull();
 expect(request).not.toHaveBeenCalledWith('/guestlist/');
});
it('keeps contacts usable when statistics fail and supports retry without fabricated zeroes',async()=>{
 const normal=api();let fail=true;
 const request=vi.fn(path=>path === '/analytics/guests' && fail?Promise.reject(new Error('Statistics unavailable')):normal(path));
 const {interaction}=mount(request);await screen.findByRole('heading',{name:'First Guest'});
 expect((await screen.findByRole('alert')).textContent).toContain('Statistics unavailable');
 const card=screen.getByRole('button',{name:/First Guest.*Booked/});expect(within(card).getAllByText('—')).toHaveLength(3);
 expect(screen.getByRole('button',{name:'Add Guest'}).disabled).toBe(false);
 fail=false;await interaction.click(screen.getByRole('button',{name:'Retry statistics'}));
 await within(card).findByText('Returning');
});
it('keeps failed history distinct from empty history and blocks deletion until a successful read',async()=>{
 const normal=api();let fail=true;
 const request=vi.fn(path=>path === '/analytics/guests/102' && fail?Promise.reject(new Error('History unavailable')):normal(path));
 const {interaction}=mount(request);await interaction.click(await screen.findByRole('button',{name:/Second Guest.*Booked/}));
 const dialog=screen.getByRole('dialog',{name:'Guest Profile'});
 expect((await within(dialog).findByRole('alert')).textContent).toContain('History unavailable');
 expect(within(dialog).queryByText('No registration history')).toBeNull();
 expect(within(dialog).getByRole('button',{name:'Delete Guest'}).disabled).toBe(true);
 fail=false;await interaction.click(within(dialog).getByRole('button',{name:'Retry history'}));
 await within(dialog).findByText('No registration history');
 expect(within(dialog).getByRole('button',{name:'Delete Guest'}).disabled).toBe(false);
});
it('rejects another guests history rather than displaying private activity',async()=>{
 const normal=api();const request=vi.fn(path=>path === '/analytics/guests/101'?Promise.resolve({...metric,history:[{...booking,person_id:102}]}):normal(path));
 const {interaction}=mount(request);await interaction.click(await screen.findByRole('button',{name:/First Guest.*Booked/}));
 const dialog=screen.getByRole('dialog',{name:'Guest Profile'});
 expect((await within(dialog).findByRole('alert')).textContent).toContain('invalid guest registration history');
 expect(within(dialog).queryByText('Actual Event')).toBeNull();
});
it('discards late history when switching profiles',async()=>{
 const normal=api();let finish;
 const request=vi.fn(path=>path === '/analytics/guests/101'?new Promise(resolve=>{finish=resolve;}):normal(path));
 const {interaction}=mount(request);await interaction.click(await screen.findByRole('button',{name:/First Guest.*Booked/}));
 await screen.findByText('Loading registration history…');
 await interaction.click(screen.getByRole('button',{name:'Close modal'}));
 await interaction.click(screen.getByRole('button',{name:/Second Guest.*Booked/}));
 const dialog=screen.getByRole('dialog',{name:'Guest Profile'});await within(dialog).findByText('No registration history');
 finish({...metric,history:[booking]});
 await waitFor(()=>expect(within(dialog).queryByText('Actual Event')).toBeNull());
 expect(within(dialog).getByRole('heading',{name:'Second Guest'})).toBeTruthy();
});
it('rejects invalid or duplicate metrics instead of mixing profiles',async()=>{
 const normal=api();const request=vi.fn(path=>path === '/analytics/guests'?Promise.resolve({summary:{total_guests:2,attended_guests:1,returning_guests:1},guests:[metric,metric]}):normal(path));
 mount(request);expect((await screen.findByRole('alert')).textContent).toContain('inconsistent Blackbook');
});
