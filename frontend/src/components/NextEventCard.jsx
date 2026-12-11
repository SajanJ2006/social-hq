import { CalendarDays, MapPin, ArrowRight } from 'lucide-react'

import { Link } from 'react-router-dom'

function NextEventCard({ name, date, venue, registrations, target }) {
    
    const percentage = target > 0 ? Math.round((registrations / target) * 100): 0

    const remaining = Math.max(target - registrations, 0)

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
                        {registrations} / {target}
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
                        {percentage}% of registration target
                    </span>

                    <span>
                        {remaining} remaining
                    </span>

                </div>
            </div>
        </div>
    )

}

export default NextEventCard