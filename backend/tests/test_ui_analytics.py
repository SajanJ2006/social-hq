"""Event and Blackbook metrics stay keyed to their owning event/guest."""
from datetime import date, datetime

import pytest

from test_auth import setup, password_hash
from test_guests import guests_setup
from test_guestlists import registration_setup, create_entry
from test_analytics import performance_setup
from models import Guest, Person, Event, Attendance, Conversion, Guestlist


def test_event_counts_are_independent_and_include_empty_events(performance_setup):
    context,_,_=performance_setup
    client,db,headers,ids,events,_,_,_=context
    empty=Event(Event_name='No registrations',Event_date=date(2027,1,1));db.add(empty);db.commit()
    response=client.get('/analytics/events',headers=headers['manager'])
    assert response.status_code == 200,response.text
    rows={row['Event_id']:row for row in response.json()}
    assert (rows[events[0].Event_id]['registrations'],rows[events[0].Event_id]['arrivals'],rows[events[0].Event_id]['attendance']) == (3,2,7)
    assert (rows[events[1].Event_id]['registrations'],rows[events[1].Event_id]['arrivals'],rows[events[1].Event_id]['attendance']) == (1,1,2)
    assert (rows[empty.Event_id]['registrations'],rows[empty.Event_id]['arrivals']) == (0,0)
    assert rows[events[0].Event_id]['Event_name']=='Friday Test'
    assert not {'notes','email','phone'} & rows[events[0].Event_id].keys()
    own={row['Event_id']:row for row in client.get('/analytics/events',headers=headers['promoter1']).json()}
    assert (own[events[0].Event_id]['registrations'],own[events[0].Event_id]['arrivals'],own[events[0].Event_id]['attendance']) == (2,1,3)
    assert own[events[1].Event_id]['arrivals']==1
    assert client.get('/analytics/events',headers=headers['door']).status_code==403


def test_blackbook_guest_totals_never_mix_other_guests_and_cancelled_arrivals_remain(performance_setup):
    context,entries,_=performance_setup
    client,db,headers,_,_,_,_,_=context
    empty=Guest(person=Person(fname='No',lname='Bookings'));db.add(empty);db.commit()
    response=client.get('/analytics/guests',headers=headers['manager'])
    assert response.status_code==200,response.text
    data=response.json();rows={row['person_id']:row for row in data['guests']}
    assert data['summary']==dict(total_guests=6,attended_guests=3,returning_guests=0)
    for index,entry in enumerate(entries):
        row=rows[entry['person_id']]
        expected=(0,0) if index==2 else (1,1) if index in (0,3,4) else (1,0)
        assert (row['registrations'],row['arrivals'])==expected
    assert rows[entries[3]['person_id']]['category']=='First-time'
    assert rows[entries[3]['person_id']]['conversion_rate']==100.0
    assert rows[empty.person_id]['category']=='New Guest'
    assert rows[empty.person_id]['registrations']==0


def test_blackbook_profile_history_is_guest_specific_and_includes_cancelled_bookings(performance_setup):
    context,entries,_=performance_setup
    client,_,headers,_,_,_,_,_=context
    entry=entries[3]
    response=client.get(f"/analytics/guests/{entry['person_id']}",headers=headers['manager'])
    assert response.status_code==200,response.text
    data=response.json()
    assert len(data['history'])==1
    history=data['history'][0]
    assert history['entry_id']==entry['entry_id'] and history['status']==0 and history['arrived']
    assert history['event_name']=='Saturday Test' and history['promoter_name']=='Alice Alpha'
    assert data['arrivals']==1 and history['group_size']==2
    assert client.get('/analytics/guests/99999',headers=headers['manager']).status_code==404


@pytest.mark.parametrize('role',['promoter1','promoter2','door'])
def test_blackbook_analytics_remain_manager_only(performance_setup,role):
    context,entries,_=performance_setup
    client,_,headers,*_=context
    for path in ('/analytics/guests',f"/analytics/guests/{entries[0]['person_id']}"):
        assert client.get(path,headers=headers[role]).status_code==403
        assert client.get(path).status_code in (401,403)


def test_same_guest_at_multiple_events_has_one_visit_per_event_and_correct_category(registration_setup):
    client,db,headers,_,events,_,_,_=registration_setup
    first=create_entry(registration_setup)
    for index in range(5):
        if index==0: entry=first
        else:
            event=events[1] if index==1 else Event(Event_name=f'Visit {index}',status=2)
            if index>1:db.add(event);db.flush()
            entry_row=Guestlist(person_id=first['person_id'],event_id=event.Event_id,promoter_id=first['promoter_id'],status=1)
            db.add(entry_row);db.flush();entry={'entry_id':entry_row.entry_id,'event_id':event.Event_id}
        # Multiple legacy attendance/conversion rows must not multiply this visit.
        for group_size in (3,9):
            arrival=Attendance(person_id=first['person_id'],event_id=entry['event_id'],group_size=group_size,check_in_time=datetime.now())
            db.add(arrival);db.flush();db.add(Conversion(entry_id=entry['entry_id'],attendance_id=arrival.attendance_id))
        db.commit()
        guest=client.get(f"/analytics/guests/{first['person_id']}",headers=headers['manager']).json()
        assert guest['arrivals']==index+1 and guest['registrations']==index+1
        assert guest['category']==('First-time' if index==0 else 'Returning' if index<4 else 'Regular')
    assert len(guest['history'])==5
    summary=client.get('/analytics/guests',headers=headers['manager']).json()['summary']
    assert summary==dict(total_guests=1,attended_guests=1,returning_guests=1)
    event_rows=client.get('/analytics/events',headers=headers['manager']).json()
    assert all(row['arrivals']<=1 for row in event_rows)


def test_unknown_group_sizes_do_not_change_visit_counts_or_invent_people(performance_setup):
    context,entries,_=performance_setup
    client,db,headers,_,events,_,_,_=context
    entry=entries[1]
    db.add(Attendance(person_id=entry['person_id'],event_id=entry['event_id'],group_size=None));db.commit()
    guest=client.get(f"/analytics/guests/{entry['person_id']}",headers=headers['manager']).json()
    assert guest['arrivals']==1 and guest['category']=='First-time'
    row=next(row for row in client.get('/analytics/events',headers=headers['manager']).json() if row['Event_id']==events[0].Event_id)
    assert row['arrivals']==3 and row['attendance'] is None


def test_bad_conversion_link_never_credits_another_guest_or_event(performance_setup):
    context,entries,_=performance_setup
    client,db,headers,_,events,_,_,_=context
    first,pending=entries[0],entries[1]
    actual=db.query(Attendance).filter_by(person_id=first['person_id'],event_id=first['event_id']).first()
    db.add(Conversion(entry_id=pending['entry_id'],attendance_id=actual.attendance_id))
    wrong_event=Guestlist(person_id=first['person_id'],event_id=events[1].Event_id,
                         promoter_id=first['promoter_id'],status=1)
    db.add(wrong_event);db.flush()
    db.add(Conversion(entry_id=wrong_event.entry_id,attendance_id=actual.attendance_id));db.commit()
    pending_guest=client.get(f"/analytics/guests/{pending['person_id']}",headers=headers['manager']).json()
    assert pending_guest['arrivals']==0 and not pending_guest['history'][0]['arrived']
    first_guest=client.get(f"/analytics/guests/{first['person_id']}",headers=headers['manager']).json()
    assert first_guest['registrations']==2 and first_guest['arrivals']==1
    rows={row['Event_id']:row for row in client.get('/analytics/events',headers=headers['manager']).json()}
    assert rows[events[0].Event_id]['arrivals']==2
    assert rows[events[1].Event_id]['arrivals']==1


@pytest.mark.parametrize('missing',['person','event','both'])
def test_unlinked_incomplete_attendance_never_credits_unrelated_registrations(registration_setup,missing):
    client,db,headers,_,events,_,_,_=registration_setup
    entry=create_entry(registration_setup)
    attendance=Attendance(person_id=None if missing in ('person','both') else entry['person_id'],
        event_id=None if missing in ('event','both') else entry['event_id'],group_size=7)
    db.add(attendance);db.commit()
    guest=client.get(f"/analytics/guests/{entry['person_id']}",headers=headers['manager']).json()
    assert guest['arrivals']==0 and not guest['history'][0]['arrived']
    assert guest['history'][0]['attendance_id'] is None
    # An explicit conversion supplies missing identity, without granting any other entry credit.
    db.add(Conversion(entry_id=entry['entry_id'],attendance_id=attendance.attendance_id));db.commit()
    guest=client.get(f"/analytics/guests/{entry['person_id']}",headers=headers['manager']).json()
    assert guest['arrivals']==1 and guest['history'][0]['group_size']==7
