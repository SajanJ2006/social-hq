import { useState } from "react"
import PageHeader from "../components/PageHeader"
import ActionButton from "../components/ActionButton"
import { mockEvents } from "../data/mockEvents"
import { Plus, CalendarDays, Activity, Clock, CircleCheck, Pencil, Trash2 } from 'lucide-react'
import StatCard from "../components/StatCard"
import SearchBar from "../components/SearchBar"
import FilterBar from "../components/FilterBar"
import DataTable from "../components/DataTable"
import StatusBadge from "../components/StatusBadge"
import EventFormModal from "../components/EventFormModal"
import ConfirmDialog from "../components/ConfirmDialog"
import { useAuth } from "../context/AuthContext"
import { ROLES } from "../config/permissions"


function Events () {
    
    const { user } = useAuth()
    const canManageEvents = user?.role === ROLES.MANAGER

    const [events, setEvents] = useState(mockEvents)
    const [isCreateOpen, setIsCreateOpen] = useState(false)
    const [editingEvent, setEditingEvent] = useState(null)
    const [deletingEvent, setDeletingEvent] = useState(null)
    const [search, setSearch] = useState("")
    const [filters, setFilters] = useState({venue: "", status: ""})

    const totalEvents = events.length
    const activeEvents = events.filter(event => event.status === "active").length
    const scheduledEvents = events.filter(event => event.status === "scheduled").length
    const completedEvents = events.filter(event => event.status === "completed").length

    const eventFilters = [
        {
            key: "venue",
            label: "Venue",
            placeholder: "All venues",
            options: [...new Set(events.map(event => event.venue))].map(venue => ({value: venue, label: venue}))
        },
        {
            key: "status",
            label: "Status",
            placeholder: "All statuses",
            options: [
                {value: "active", label: "Active"},
                {value: "scheduled", label: "scheduled"},
                {value: "completed", label: "Completed"},
                {value: "cancelled", label: "Cancelled"}
            ]
        }
    ]

    const filteredEvents = events.filter(event => {
        
        const query = search.trim().toLowerCase()

        const matchesSearch = event.name.toLowerCase().includes(query) || event.venue.toLowerCase().includes(query) || event.genre.toLowerCase().includes(query)

        const matchesVenue = !filters.venue || event.venue === filters.venue

        const matchesStatus = !filters.status || event.status === filters.status

        return matchesSearch && matchesVenue && matchesStatus
    })

    function handleFilterChange(key, value) {
        setFilters(previous => ({
            ...previous,
            [key]: value
        }))
    }

    function handleResetFilters() {
        setFilters({
            venue: "",
            status: ""
        })
    }    

    function handleCreateEvent(eventData) {
        if (!canManageEvents) return
        setEvents(previous => [
            {
                ...eventData,
                id: Math.max(0, ...previous.map(event => event.id)) + 1,
                registrations: 0,
                arrivals: 0
            },
            ...previous 
        ])

        setSearch("")
        handleResetFilters()
    }

    function handleUpdateEvent(eventData) {
        if (!canManageEvents) return
        setEvents(previous =>
            previous.map(event =>
                event.id === editingEvent.id ? {...event, ...eventData} : event
            )
        )

        setEditingEvent(null)
    }

    function handleDeleteEvent() {
        if (!canManageEvents) return
        if (!deletingEvent) return

        setEvents(previous =>
            previous.filter(event =>
                event.id !== deletingEvent.id
            )
        )

        setDeletingEvent(null)
    }

    function formatEventDate(date) {
        return new Date(`${date}T00:00:00`).toLocaleDateString(
            "en-us", 
            {
                month: "short",
                day: "numeric",
                year: "numeric"
            }
        )
    }

    const columns = [
        {
            key: "name",
            label: "Event",
            render: event => (
                <div className = "table-primary-cell">
                    <strong>{event.name}</strong>
                    <span>{event.genre}</span>
                </div>
            )
        },
        {
            key: "venue",
            label: "Venue"
        },
        {
            key: "date",
            label: "Date",
            render: event => formatEventDate(event.date)
        },
        {
            key: "registrations",
            label: "Registered",
            render: event => (
                <strong>
                    {event.registrations.toLocaleString()}
                </strong>
            )
        },
        {
            key: "arrivals",
            label: "Arrivals"
        },
        {
            key: "capacity",
            label: "Capacity"
        },
        {
            key: "status",
            label: "Status",
            render: event => (
                <StatusBadge status={event.status} />
            )
        },
        {
            key: "actions",
            label: "Actions",
            render: event => (
                <div className = "table-row-actions">
    
                    <button
                        type = "button"
                        className = "table-action-button"
                        aria-label = {`Edit ${event.name}`}
                        onClick = {() => setEditingEvent(event)}
                    >
                        <Pencil size = {16} />
                    </button>
    
                    <button
                        type = "button"
                        className = "table-action-button table-action-danger"
                        aria-label = {`Delete ${event.name}`}
                        onClick = {() => setDeletingEvent(event)}
                    >
                        <Trash2 size = {16} />
                    </button>
    
                </div>
            )
        }
    ]
    
    const visibleColumns = canManageEvents ? columns : columns.filter(column => column.key !== "actions")

    return (
        
        <div className = "management-page">
            
            <PageHeader
                title = "Events"
                description = {canManageEvents ? "Create, manage, and monitor your nightlife events." : "Browser upcoming and past nightlife events."}
            >
                {canManageEvents && (
                    <ActionButton
                        icon = {Plus}
                        onClick = {() => setIsCreateOpen(true)}
                    >
                        Create Event
                    </ActionButton>
                )}
                
            </PageHeader>

            <div className = "dashboard-stats">

                <StatCard
                    title = "Total Events"
                    value = {totalEvents}
                    description = "All managed events"
                    icon ={ CalendarDays}
                    color = "blue"
                />

                <StatCard
                    title = "Active Events"
                    value = {activeEvents}
                    description = "Currently active"
                    icon = {Activity}
                    color = "green"
                />

                <StatCard
                    title = "Scheduled Events"
                    value = {scheduledEvents}
                    description = "Upcoming events"
                    icon = {Clock}
                    color = "yellow"
                />

                <StatCard
                    title = "Completed Events"
                    value = {completedEvents}
                    description = "Past events"
                    icon = {CircleCheck}
                    color = "red"
                />

            </div>

            <div className = "management-panel">

                <div className = "management-panel-header">

                    <div className = "analytics-heading">
                        <h2>All Events</h2>
                        <p>Manage your scheduled and past events.</p>
                    </div>

                    <span className = "management-record-count">
                        {filteredEvents.length} of {events.length} events
                    </span>
                </div>

                <div className = "management-toolbar">

                    <SearchBar
                        value = {search}
                        onChange = {setSearch}
                        placeholder = "Search events..."
                    />

                    <FilterBar
                        filters = {eventFilters}
                        values = {filters}
                        onChange = {handleFilterChange}
                        onReset = {handleResetFilters}
                    />
                </div>

                <DataTable
                    columns = {visibleColumns}
                    rows = {filteredEvents}
                    emptyMessage = "No events found"
                    emptyDescription = "Try adjusting your search or filters."
                />
            </div>

            <EventFormModal
                isOpen = {isCreateOpen}
                onClose = {() => setIsCreateOpen(false)}
                onSubmit = {handleCreateEvent}
            />
            {editingEvent && (
                <EventFormModal
                    key = {editingEvent.id}
                    isOpen = {true}
                    event = {editingEvent}
                    onClose = {() => setEditingEvent(null)}
                    onSubmit = {handleUpdateEvent}
                />
            )}

            <ConfirmDialog 
                isOpen = {Boolean(deletingEvent)}
                onClose = {() => setDeletingEvent(null)}
                onConfirm = {handleDeleteEvent}
                title = "Delete Event"
                message = {`Are you sure you want to delete "${deletingEvent?.name}"? This action cannot be undone.`}
                confirmLabel = "Delete Event"
                cancelLabel = "Cancel"
                variant = "danger"
            />
        </div>
        
    )
}

export default Events