import { Cake, ChevronRight } from "lucide-react";

import { getUpcomingBirthdays } from "../utils/guestAnalytics";

function UpcomingBirthdays({ guests, onSelectGuest }) {

    const birthdays = getUpcomingBirthdays(guests)

    return (
        <div className = "management-panel birthday-panel">

            <div className = "birthday-panel-header">

                <div className = "birthday-panel-title">

                    <Cake size = {20} />

                    <h2>Upcoming Birthdays</h2>

                </div>

                <span>Next 30 days</span>

            </div>

            {birthdays.length === 0 ? (

                <p className = "birthday-empty">
                    No upcoming birthdays in the next 30 days.
                </p>

            ) : (

                <div className = "birthday-grid">

                    {birthdays.map(guest => (

                        <button
                            type = "button"
                            className = "birthday-card"
                            key = {guest.person_id}
                            onClick = {() => onSelectGuest(guest)}
                        >

                            <div className = "birthday-date">

                                <span>
                                    {guest.upcomingBirthday.date.toLocaleDateString("en-US", { month: "short" })}
                                </span>

                                <strong>
                                    {guest.upcomingBirthday.date.getDate()}
                                </strong>

                            </div>

                            <div className = "birthday-guest">

                                <strong>
                                    {guest.fname} {guest.lname}
                                </strong>

                                <span>
                                    {guest.upcomingBirthday.daysUntil === 0 ? "Birthday today!" : guest.upcomingBirthday.daysUntil === 1 ? "Tomorrow" : `In ${guest.upcomingBirthday.daysUntil} days`}
                                </span>

                            </div>

                            <ChevronRight size = {16} />

                        </button>

                    ))}

                </div>

            )}

        </div>
    )
}

export default UpcomingBirthdays