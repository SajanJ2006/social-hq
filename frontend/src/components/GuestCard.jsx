import { ArrowUpRight, Cake } from "lucide-react";
import { getGuestStats, getGuestInitials, getGuestCategory } from "../utils/guestAnalytics";

const guestColors = [
    "#397bff",
    "#ff334b",
    "#ffd230",
    "#4ade80"
]

function GuestCard({ guest, guestlists, onClick }) {

    const stats = getGuestStats(guest, guestlists)

    const initials = getGuestInitials(guest)

    const category = getGuestCategory(stats.arrivals)

    const color = guestColors[guest.person_id % guestColors.length]

    const birthday = guest.birthday ? new Date(`${guest.birthday}T00:00:00`).toLocaleDateString("en-US", {month: "long", day: "numeric"}): null

    return (
        <button
            type = "button"
            className = "guest-card"
            onClick = {() => onClick(guest)}
        >

            <div className = "guest-card-header">

                <div
                    className = "guest-avatar"
                    style = {{
                        color: color,
                        backgroundColor: `${color}22`
                    }}
                >
                    {initials}
                </div>

                <ArrowUpRight size = {18} />

            </div>

            <div className = "guest-card-identity">

                <h3>{guest.fname} {guest.lname}</h3>

                <p>{guest.phone || "No phone number"}</p>

                {birthday && (
                    <span className = "guest-card-birthday">

                        <Cake size = {14} />

                        {birthday}

                    </span>
                )}

            </div>

            <div className = "guest-card-stats">

                <div>
                    <span>Booked</span>
                    <strong>{stats.registrations ?? "—"}</strong>
                </div>

                <div>
                    <span>Arrived</span>
                    <strong>{stats.arrivals ?? "—"}</strong>
                </div>

                <div>
                    <span>Conversion</span>
                    <strong>{stats.conversionRate === null ? "—" : `${stats.conversionRate}%`}</strong>
                </div>

            </div>

            <div className = "guest-conversion-track">

                <div
                    className = "guest-conversion-fill"
                    style = {{width: `${stats.conversionRate ?? 0}%`, backgroundColor: color}}
                />

            </div>

            <div className = "guest-card-footer">

                <span>{category}</span>

                <span className = "guest-profile-link">
                    View Profile
                </span>

            </div>

        </button>
    )
}

export default GuestCard