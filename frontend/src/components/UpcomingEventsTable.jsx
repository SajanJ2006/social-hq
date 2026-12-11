import { ArrowRight, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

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

            <div className = "table-container">

                <table className = "data-table">

                    <thead>
                        <tr>
                            <th>Event</th>
                            <th>Date</th>
                            <th>Venue</th>
                            <th>Registered</th>
                            <th>Status</th>
                            <th aria-label = "Actions"></th>
                        </tr>
                    </thead>
                    <tbody>

                        {upcomingEvents.map((event) => (

                            <tr key = {event.id}>
                                <td>
                                    <div className = "table-primary-cell">
                                        <strong>{event.name}</strong>
                                        <span>{event.genre}</span>
                                    </div>
                                </td>

                                <td>{event.date}</td>
                                <td>{event.venue}</td>
                                <td>
                                    <strong>
                                        {event.registrations.toLocaleString()}
                                    </strong>
                                </td>

                                <td>
                                    <span className = { `status-badge status-${event.status}`}>
                                        <span className = "status-dot" />
                                        {event.status}
                                    </span>
                                </td>

                                <td>
                                    <Link
                                        to = "/events"
                                        className = "table-action-button"
                                        aria-label = {`Manage ${event.name}`}
                                    >
                                        <ChevronRight size = {18} />
                                    </Link>
                                </td>
                                
                            </tr>
                        ))}

                    </tbody>

                </table>

            </div>

        </div>
    )
}

export default UpcomingEventsTable