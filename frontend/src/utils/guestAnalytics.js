function getGuestStats(guest, guestlists) {
    // null means the history API is not connected; zero would claim no activity.
    if (guestlists === null) return { registrations: null, arrivals: null, conversionRate: null }

    const registrations = guestlists.filter(entry => entry.person_id === guest.person_id && entry.status !== "cancelled")

    const arrivals = registrations.filter(entry => entry.arrived).length

    const conversionRate = registrations.length > 0 ? ((arrivals / registrations.length) * 100).toFixed(1) : "0.0"

    return {
        registrations: registrations.length,
        arrivals: arrivals,
        conversionRate: conversionRate
    }
}

function getGuestInitials(guest) {

    return `${guest.fname?.[0] || ""}${guest.lname?.[0] || ""}`.toUpperCase()
}

function getGuestCategory(arrivals) {
    if (arrivals === null) return "Not connected"

    if (arrivals >= 5) return "Regular"

    if (arrivals >= 2) return "Returning"

    if (arrivals === 1) return "First-time"

    return "New Guest"
}

function getUpcomingBirthday(birthday) {

    if (!birthday) return null

    const [, month, day] = birthday.split("-").map(Number)

    if (!month || !day) return null

    const now = new Date()

    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()
    )

    let nextBirthday = new Date(
        today.getFullYear(),
        month - 1,
        day
    )

    if (nextBirthday < today) {

        nextBirthday = new Date(
            today.getFullYear() + 1,
            month - 1,
            day
        )
    }

    const daysUntil = Math.round((nextBirthday - today) / 86400000)

    return {
        date: nextBirthday,
        daysUntil: daysUntil
    }
}

function getUpcomingBirthdays(guests, days = 30) {

    return guests
        .map(guest => ({
            ...guest,
            upcomingBirthday: getUpcomingBirthday(guest.birthday)
        }))
        .filter(guest =>
            guest.upcomingBirthday !== null &&
            guest.upcomingBirthday.daysUntil <= days
        )
        .sort((a, b) =>
            a.upcomingBirthday.daysUntil -
            b.upcomingBirthday.daysUntil
        )
}

export {getGuestStats, getGuestInitials, getGuestCategory, getUpcomingBirthday, getUpcomingBirthdays}