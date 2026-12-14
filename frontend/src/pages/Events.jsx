import ConfirmDialog from '../components/ConfirmDialog';
import useDeletion from '../hooks/useDeletion';
import { deleteEvent } from '../api/deletions';
import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import ActionButton from '../components/ActionButton';
import { Plus, CalendarDays, Activity, Clock, CircleCheck, Pencil, Trash2 } from 'lucide-react';
import StatCard from '../components/StatCard';
import SearchBar from '../components/SearchBar';
import FilterBar from '../components/FilterBar';
import DataTable from '../components/DataTable';
import StatusBadge from '../components/StatusBadge';
import EventFormModal from '../components/EventFormModal';
import LoadingState from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../config/permissions';
import { EVENT_STATUSES, eventTypeLabel, eventStatusLabel, eventStatusClass } from '../config/events';
import { loadEvents, createEvent, updateEvent } from '../api/events';

function EventsContent() {
  const { user, request } = useAuth();
  const canManageEvents = user.roles.includes(ROLES.MANAGER);
  const [events, setEvents] = useState([]);
    const deletion = useDeletion(target => deleteEvent(request, target), target => {
        setEvents(previous => previous.filter(row => row.Event_id !== target.Event_id));

    });

  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ Venue_id: '', status: '' });

  useEffect(() => {
    let active = true;
    loadEvents(request).then(data => {
      if (active) { setEvents(data.events); setVenues(data.venues); setLoadError(''); }
    }).catch(error => {
      if (active) setLoadError(error.message);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [request, reload]);

  const venueFor = event => venues.find(venue => venue.Venue_id === event.Venue_id);
  const venueLabel = event => venueFor(event)?.Venue_name || (event.Venue_id == null ? 'Not set' : `Venue ${event.Venue_id}`);
  const filteredEvents = events.filter(event => {
    const query = search.trim().toLowerCase();
    const matchesSearch = [event.Event_name, venueLabel(event), eventTypeLabel(event.Event_type)].some(value => String(value ?? '').toLowerCase().includes(query));
    return matchesSearch && (filters.Venue_id === '' || event.Venue_id === Number(filters.Venue_id)) &&
      (filters.status === '' || event.status === Number(filters.status));
  });
  const eventFilters = [
    { key: 'Venue_id', label: 'Venue', placeholder: 'All venues', options: venues.map(venue => ({ value: venue.Venue_id, label: venue.Venue_name || `Venue ${venue.Venue_id}` })) },
    { key: 'status', label: 'Status', placeholder: 'All statuses', options: EVENT_STATUSES },
  ];

  async function handleCreateEvent(data) {
    const saved = await createEvent(request, data);
    setEvents(previous => [saved, ...previous]);
    setReload(value => value + 1);
    setSearch('');
    setFilters({ Venue_id: '', status: '' });
  }

  async function handleUpdateEvent(data) {
    const saved = await updateEvent(request, editingEvent.Event_id, data);
    setEvents(previous => previous.map(event => event.Event_id === saved.Event_id ? {...event,...saved} : event));
  }

  const columns = [
    { key: 'Event_name', label: 'Event', render: event => <div className="table-primary-cell"><strong>{event.Event_name || 'Not set'}</strong><span>{eventTypeLabel(event.Event_type)}</span></div> },
    { key: 'Venue_id', label: 'Venue', render: venueLabel },
    { key: 'Event_date', label: 'Date', render: event => <div className="table-primary-cell"><span>{event.Event_date ? new Date(`${event.Event_date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Not set'}</span><span>{event.Start_time ?? 'Start time not set'}</span></div> },
    { key: 'registrations', label: 'Registered', render: event => event.registrations ?? '—' },
    { key: 'arrivals', label: 'Arrivals', render: event => event.arrivals ?? '—' },
    { key: 'Capacity', label: 'Venue Capacity', render: event => venueFor(event)?.Capacity ?? 'Not set' },
    { key: 'status', label: 'Status', render: event => <StatusBadge status={eventStatusClass(event.status)} label={eventStatusLabel(event.status)} /> },
    { key: 'actions', label: 'Actions', render: event => <div className="table-row-actions">
      <button type="button" className="table-action-button" aria-label={`Edit ${event.Event_name}`} onClick={() => setEditingEvent(event)}><Pencil size={16} /></button>
      <button type="button" className="table-action-button table-action-danger" aria-label={`Delete ${event.Event_name}`} onClick={() => deletion.open(event)} title="Delete event"><Trash2 size={16} /></button>
    </div> },
  ];

  return (
    <div className="management-page">
      <PageHeader title="Events" description={canManageEvents ? 'Create, manage, and monitor your nightlife events.' : 'Browse upcoming and past nightlife events.'}>
        {canManageEvents && <ActionButton icon={Plus} disabled={loading || Boolean(loadError) || venues.length === 0} onClick={() => setIsCreateOpen(true)}>Create Event</ActionButton>}
      </PageHeader>
      <div className="dashboard-stats">
        <StatCard title="Total Events" value={loading || loadError ? '—' : events.length} description="All managed events" icon={CalendarDays} color="blue" />
        <StatCard title="Active Events" value={loading || loadError ? '—' : events.filter(event => event.status === 2).length} description="Currently active" icon={Activity} color="green" />
        <StatCard title="Scheduled Events" value={loading || loadError ? '—' : events.filter(event => event.status === 1).length} description="Upcoming events" icon={Clock} color="yellow" />
        <StatCard title="Completed Events" value={loading || loadError ? '—' : events.filter(event => event.status === 3).length} description="Past events" icon={CircleCheck} color="red" />
      </div>
      <div className="management-panel">
        <div className="management-panel-header">
          <div className="analytics-heading"><h2>All Events</h2><p>Manage your scheduled and past events.</p></div>
          {!loading && !loadError && <span className="management-record-count">{filteredEvents.length} of {events.length} events</span>}
        </div>
        <div className="management-toolbar">
          <SearchBar value={search} onChange={setSearch} placeholder="Search events..." />
          <FilterBar filters={eventFilters} values={filters} onChange={(key, value) => setFilters(previous => ({ ...previous, [key]: value }))} onReset={() => setFilters({ Venue_id: '', status: '' })} />
        </div>
        {loading ? <LoadingState title="Loading events…" /> : loadError ? <div role="alert"><p>{loadError}</p><ActionButton onClick={() => { setLoading(true); setReload(value => value + 1); }}>Retry</ActionButton></div> :
          <DataTable columns={canManageEvents ? columns : columns.filter(column => column.key !== 'actions')} rows={filteredEvents} rowKey="Event_id" emptyMessage="No events found" emptyDescription="Create an event or adjust your search and filters." />}
      </div>
      {isCreateOpen && <EventFormModal isOpen onClose={() => setIsCreateOpen(false)} onSubmit={handleCreateEvent} venues={venues} Staff_id={user.staffID} />}
      {editingEvent && <EventFormModal key={editingEvent.Event_id} isOpen event={editingEvent} onClose={() => setEditingEvent(null)} onSubmit={handleUpdateEvent} venues={venues} Staff_id={editingEvent.Staff_id ?? user.staffID} />}
      <ConfirmDialog isOpen={deletion.target !== null} onClose={deletion.close} onConfirm={deletion.confirm}
        title="Delete Event" message={`Delete ${deletion.target?.Event_name || "this event"}? Events with registrations, attendance or reservations cannot be deleted.`} confirmLabel="Delete Event"
        loading={deletion.pending} error={deletion.error} />
    </div>
  );
}
function Events() {
  const {user} = useAuth();
  return <EventsContent key={`${user?.person_id}:${user?.roles?.join(',')}:${user?.promoterID}`} />;
}
export default Events;
