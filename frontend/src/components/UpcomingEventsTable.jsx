import { ArrowRight, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import StatusBadge from "./StatusBadge";
import DataTable from "./DataTable";
import LoadingState from './LoadingState';
import {eventTypeLabel,eventStatusLabel,eventStatusClass} from '../config/events';

const columns = [
    {
        key: "Event_name",
        label: "Event",
        render: (event) => (
            <div className = "table-primary-cell">
                <strong>{event.Event_name || `Event #${event.Event_id}`}</strong>
                <span>{eventTypeLabel(event.Event_type)}</span>
            </div>
        )
    },
    {
        key: "Event_date",
        label: "Date",
        render: event => event.Event_date ? new Date(`${event.Event_date}T00:00:00`).toLocaleDateString("en-CA",{month:"short",day:"numeric"}) : "Not set"
    },
    {
        key: "Venue_name",
        label: "Venue",
        render: event => event.Venue_name || "Not set"
    },
    {
        key: "registrations",
        label: "Registered",
        render: (event) => (
            <strong>
                {event.registrations.toLocaleString()}
            </strong>
        )
    },
    {
        key: "status",
        label: "Status",
        render: (event) => (
            <StatusBadge status={eventStatusClass(event.status)} label={eventStatusLabel(event.status)} />
        )
    },
    {
        key: "actions",
        label: "",
        render: (event) => (
            <Link
                to = "/events"
                className = "table-action-button"
                aria-label = {`Manage ${event.Event_name}`}
            >
                <ChevronRight size={18} />
            </Link>
        )
    }
]

function UpcomingEventsTable({events=[],loading=false,error=''}) {
    return (
        <div className = "upcoming-events-card">

            <div className = "upcoming-events-header">

                <div className = "analytics-heading">
                    <h2>Upcoming Events</h2>
                    <p>
                        Manage and monitor your scheduled events
                    </p>
                </div>

                <Link 
                    to = "/events"
                    className = "upcoming-events-link"
                >
                    View all events
                    <ArrowRight size = {16} />
                </Link>
            </div>

            {loading ? <LoadingState compact title="Loading scheduled events…" /> : error ? <p>Scheduled events unavailable.</p> : <DataTable
                columns = {columns}
                rows = {events}
                rowKey = "Event_id"
                emptyMessage = "No upcoming events"
                emptyDescription = "Scheduled events will appear here."
            />}

        </div>
    )
}

export default UpcomingEventsTable