import { ArrowRight, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import StatusBadge from "./StatusBadge";
import DataTable from "./DataTable";

const upcomingEvents = [
    {
        id: 1,
        name: "Friday Night Social",
        genre: "Hip-Hop / R&B",
        date: "Dec 11",
        venue: "LIV",
        registrations: 325,
        status: "active"
    },
    {
        id: 2,
        name: "Saturday Sessions",
        genre: "House / EDM",
        date: "Dec 12",
        venue: "BLEU",
        registrations: 280,
        status: "active"
    },
    {
        id: 3,
        name: "December's Very Own",
        genre: "Hip-Hop / R&B",
        date: "Dec 18",
        venue: "PAPI",
        registrations: 142,
        status: "scheduled"
    },
    {
        id: 4,
        name: "Winter Wonderland",
        genre: "Open Format",
        date: "Dec 19",
        venue: "BLXST",
        registrations: 86,
        status: "scheduled"
    }
]

const columns = [
    {
        key: "name",
        label: "Event",
        render: (event) => (
            <div classame = "table-primary-cell">
                <strong>(event.name)</strong>
                <span>{event.genre}</span>
            </div>
        )
    },
    {
        key: "date",
        label: "Date"
    },
    {
        key: "venue",
        label: "Venue"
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
            <StatusBadge status={event.status} />
        )
    },
    {
        key: "actions",
        label: "",
        render: (event) => (
            <Link
                to = "/events"
                className = "table-action-button"
                aria-label = {`Manage ${event.name}`}
            >
                <ChevronRight size={18} />
            </Link>
        )
    }
]

function UpcomingEventsTable() {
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

            <DataTable
                columns = {columns}
                rows = {upcomingEvents}
                emptyMessage = "No upcoming events"
                emptyDescription = "Scheduled events will appear here."
            />

        </div>
    )
}

export default UpcomingEventsTable