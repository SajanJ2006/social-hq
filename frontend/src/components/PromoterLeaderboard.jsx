import { Trophy, ArrowUpRight } from "lucide-react";

import { getPromoterRankings } from "../utils/promoterAnalytics";

const rankColors = [
    "#ffd230",
    "#397bff",
    "#ff334b"
]

function PromoterLeaderboard({promoters, guestlists, onSelectPromoter}) {

    const rankings = getPromoterRankings(promoters, guestlists).slice(0, 5)

    return (
        <div className = "management-panel promoter-leaderboard">

            <div className = "management-panel-header">

                <div className = "promoter-leaderboard-title">

                    <Trophy size = {20} />

                    <h2>Promoter Leaderboard</h2>

                </div>

                <span className = "management-record-count">
                    Ranked by arrivals
                </span>

            </div>

            {rankings.length === 0 ? (

                <p className = "promoter-leaderboard-empty">
                    No promoters available.
                </p>

            ) : (

                <div className = "promoter-ranking-list">

                    {rankings.map((promoter, index) => {

                        const color = rankColors[index] || "#a1a1aa"

                        return (
                            <button
                                type = "button"
                                className = "promoter-ranking-row"
                                key = {promoter.promoter_id}
                                onClick = {
                                    () => onSelectPromoter(promoter)
                                }
                            >

                                <strong
                                    className = "promoter-rank"
                                    style = {{ color: color }}
                                >
                                    {String(index + 1).padStart(2, "0")}
                                </strong>

                                <div className = "promoter-ranking-info">

                                    <strong>{promoter.name}</strong>

                                    <span>
                                        {promoter.stats.registrations} booked
                                        {" · "}
                                        {promoter.stats.arrivals} arrived
                                    </span>

                                    <div className = "guest-conversion-track">

                                        <div
                                            className = "guest-conversion-fill"
                                            style = {{width: `${promoter.stats.conversionRate}%`, backgroundColor: color}}
                                        />

                                    </div>

                                </div>

                                <strong
                                    className = "promoter-ranking-rate"
                                    style = {{ color: color }}
                                >
                                    {promoter.stats.conversionRate}%
                                </strong>

                                <ArrowUpRight size = {16} />

                            </button>
                        )
                    })}

                </div>

            )}

        </div>
    )
}

export default PromoterLeaderboard