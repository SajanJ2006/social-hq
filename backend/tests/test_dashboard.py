from datetime import date,time
import pytest
from test_auth import setup,password_hash
from test_guests import guests_setup
from test_guestlists import registration_setup,create_entry
from test_analytics import performance_setup
from models import Event,Venue


def test_scheduled_status_is_authoritative_next_is_chronological_and_target_uses_venue(performance_setup):
    context,_,_=performance_setup
    client,db,headers,*_=context
    venue=Venue(venue_name='Real venue',capacity=200);db.add(venue);db.flush()
    early=Event(Event_name='Scheduled with old date',Event_date=date(2000,1,1),Start_time=time(22),status=1,Venue_id=venue.venue_id)
    later=Event(Event_name='Scheduled future',Event_date=date(2099,1,1),status=1)
    unknown=Event(Event_name='Scheduled unknown',status=1)
    cancelled=Event(Event_name='Cancelled',status=0)
    db.add_all([early,later,unknown,cancelled]);db.commit()
    response=client.get('/analytics/dashboard',headers=headers['manager'])
    assert response.status_code==200,response.text
    data=response.json()
    assert [row['Event_name'] for row in data['scheduled_events']]==['Scheduled with old date','Scheduled future','Scheduled unknown']
    assert data['next_event']['Event_id']==early.Event_id and data['next_event']['Capacity']==200
    assert client.get('/analytics/overview',headers=headers['manager']).json()['total_upcoming_events']==3


def test_chart_uses_only_latest_six_completed_events_and_own_promoter_metrics(performance_setup):
    context,entries,_=performance_setup
    client,db,headers,ids,events,*_=context
    events[0].status=3;events[1].status=3
    for index in range(6):db.add(Event(Event_name=f'Completed {index}',Event_date=date(2000+index,1,1),status=3))
    db.add(Event(Event_name='Active',Event_date=date(2100,1,1),status=2));db.commit()
    own=client.get('/analytics/dashboard',headers=headers['promoter1']).json()
    assert len(own['completed_events'])==6 and all(row['status']==3 for row in own['completed_events'])
    friday=next(row for row in own['completed_events'] if row['Event_id']==events[0].Event_id)
    assert (friday['registrations'],friday['arrivals'])==(2,1)
    admin=client.get('/analytics/dashboard',headers=headers['manager']).json()
    friday_admin=next(row for row in admin['completed_events'] if row['Event_id']==events[0].Event_id)
    assert (friday_admin['registrations'],friday_admin['arrivals'])==(3,2)
    assert 'Active' not in str(own) and 'Completed 0' not in str(own)
    totals=client.get('/analytics/overview',headers=headers['promoter1']).json()
    assert set(totals)=={'total_guests','total_promoters','total_venues','total_upcoming_events'}
    assert totals['total_guests']==5


def test_empty_dashboard_and_door_permission(registration_setup):
    client,_,headers,*_=registration_setup
    data=client.get('/analytics/dashboard',headers=headers['manager']).json()
    assert data==dict(next_event=None,scheduled_events=[],completed_events=[])
    assert client.get('/analytics/dashboard',headers=headers['door']).status_code==403
    assert client.get('/analytics/dashboard').status_code in (401,403)
