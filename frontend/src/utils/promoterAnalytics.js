// Performance is calculated by the backend from canonical attendance records.
export function getPromoterStats(promoter) {
    return promoter.stats
}

export function getPromoterRankings(promoters) {
    return [...promoters].sort((a, b) =>
        b.stats.arrivals - a.stats.arrivals ||
        Number(b.stats.conversionRate) - Number(a.stats.conversionRate) ||
        b.stats.registrations - a.stats.registrations ||
        a.promoter_id - b.promoter_id
    )
}
