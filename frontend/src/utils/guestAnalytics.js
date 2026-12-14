function getGuestStats(guest) {
    // Use canonical server calculations, including credit retained after cancellation.
    return guest.stats ?? {registrations:null,arrivals:null,conversionRate:null}
}

function getGuestInitials(guest) {

    return `${guest.fname?.[0] || ""}${guest.lname?.[0] || ""}`.toUpperCase()
}

function getGuestCategory(arrivals) {
    if (arrivals === null) return "Unavailable"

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