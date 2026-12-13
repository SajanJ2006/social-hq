function getPromoterStats(promoter, guestlists) {

    const registrations = guestlists.filter(entry => entry.promoter_id === promoter.promoter_id && entry.status !== "cancelled")

    const arrivedEntries = registrations.filter(entry => entry.arrived)

    const arrivals = arrivedEntries.length

    const attendance = arrivedEntries.reduce((total, entry) => total + (entry.group_size || 1), 0)

    const conversionRate = registrations.length > 0 ? ((arrivals / registrations.length) * 100).toFixed(1) : "0.0"

    return {registrations: registrations.length, arrivals: arrivals, attendance: attendance, conversionRate: conversionRate}
}


function getPromoterRankings(promoters, guestlists) {

    return promoters
        .map(promoter => ({
            ...promoter,
            stats: getPromoterStats(promoter, guestlists)
        }))
        .sort((a, b) =>
            b.stats.arrivals - a.stats.arrivals ||
            Number(b.stats.conversionRate) -
            Number(a.stats.conversionRate) ||
            b.stats.registrations - a.stats.registrations
        )
}


function getPromoterEventHistory(promoter, guestlists, events) {

    return events
        .map(event => {

            const eventGuestlists = guestlists.filter(entry => entry.event_id === event.id)

            return {event_id: event.id, event_name: event.name, event_date: event.date, ...getPromoterStats(promoter, eventGuestlists)}}).filter(event => event.registrations > 0).sort((a, b) => b.event_date.localeCompare(a.event_date))
}


export {getPromoterStats, getPromoterRankings, getPromoterEventHistory}