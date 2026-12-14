import { CalendarDays, MapPin, ArrowRight } from 'lucide-react'

import { Link } from 'react-router-dom'
import LoadingState from './LoadingState';
import EmptyState from './EmptyState';

function NextEventCard({ name, date, venue, registrations, target, loading=false, error='', empty=false }) {
    if (loading || error || empty) return <div className="next-event-card">
        <div className="next-event-label"><CalendarDays size={16}/><span>NEXT UPCOMING EVENT</span></div>
        {loading ? <LoadingState compact title="Loading next event…" /> : error ? <p>Next event unavailable.</p> : <EmptyState title="No scheduled events" description="Scheduled events will appear here." />}
    </div>
    const knownCapacity = Number.isInteger(target) && target > 0
    
    const percentage = knownCapacity ? Math.round((registrations / target) * 100): 0

    const remaining = knownCapacity ? Math.max(target - registrations, 0) : null

    return (
        <div className = "next-event-card">

            <div className = "next-event-label">
                <CalendarDays size = {16}/>
                <span>NEXT UPCOMING EVENT</span>
            </div>

            <div className = "next-event-main">

                <div className = "next-event-information">

                    <h2>{name}</h2>

                    <div className = "next-event-details">

                        <span>
                            <CalendarDays size = {16} />
                            {date}
                        </span>

                        <span>
                            <MapPin size = {16}/>
                            {venue}
                        </span>
                    </div>
                </div>

                <Link
                    to = "/events"
                    className = "next-event-button"
                >
                    Manage Event
                    <ArrowRight size = {18}/>
                </Link>
            </div>

            <div className = "next-event-progress">

                <div className = "next-event-progress-header">

                    <span>Guestlist registrations</span>

                    <strong>
                        {registrations} / {knownCapacity ? target : "—"}
                    </strong>

                </div>

                <div className = "progress-track">

                    <div 
                        className = "progress-fill"
                        style = {{width: `${Math.min(percentage, 100)}%`}}
                    />
                </div>

                <div className = "next-event-progress-footer">

                    <span>
                        {knownCapacity ? `${percentage}% of registration target` : "Venue capacity not set"}
                    </span>

                    <span>
                        {remaining === null ? "—" : `${remaining} remaining`}
                    </span>

                </div>
            </div>
        </div>
    )

}

export default NextEventCard