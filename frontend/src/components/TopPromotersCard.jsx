import { useEffect, useState } from "react"
import { Trophy, ArrowRight } from "lucide-react"
import { Link } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { loadPerformanceCard } from "../api/promoterPerformance"
import { getPromoterRankings } from "../utils/promoterAnalytics"
import LoadingState from "./LoadingState"
import ActionButton from "./ActionButton"

function TopPromotersCard() {

    const { user, request } = useAuth()
    const isManager = user?.roles?.includes("manager") ?? false
    const scope = isManager ? `manager:${user?.person_id}` : `promoter:${user?.promoterID}`
    const [result, setResult] = useState({ scope: null, promoters: [], error: "" })
    const [loading, setLoading] = useState(true)
    const [reload, setReload] = useState(0)
    const [sortBy, setSortBy] = useState("arrivals")

    useEffect(() => {
        let active = true
        loadPerformanceCard(request, isManager).then(promoters => {
            if (active) setResult({ scope, promoters, error: "" })
        }).catch(error => {
            if (active) setResult({ scope, promoters: [], error: error.message })
        }).finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [request, isManager, scope, reload])

    // Never retain a manager's peer results when the signed-in scope changes.
    const current = result.scope === scope
    const busy = loading || !current
    const error = current ? result.error : ""
    const rankedPromoters = getPromoterRankings(current ? result.promoters : [])
        .sort((a, b) => b.stats[sortBy] - a.stats[sortBy]).slice(0, 5)
    const highestValue = rankedPromoters[0]?.stats[sortBy] || 1

    const getInitials = (name) => {
        return name
            .split(" ")
            .filter(Boolean)
            .map(word => word[0])
            .slice(0, 2)
            .join("")
            .toUpperCase()
    }

    return (
        <div className = "top-promoters-card">

            <div className = "promoters-card-header">

                <div className = "analytics-heading">
                    <h2>{isManager ? "Top Promoters" : "Your Performance"}</h2>
                    <p>{isManager ? "Individual promoter performance" : "Your registrations and arrivals"}</p>
                </div>

                <div className = "promoters-trophy">
                    <Trophy size = {22}/>
                </div>
            </div>

            <select 
                className = "analytics-select"
                value = {sortBy}
                aria-label = {isManager ? "Rank promoters by" : "Performance metric"}
                disabled = {busy || Boolean(error)}
                onChange = {(event) =>  setSortBy(event.target.value)}
            >
                <option value = "arrivals">
                    {isManager ? "Rank by arrivals" : "Show arrivals"}
                </option>

                <option value = "registrations">
                    {isManager ? "Rank by registrations" : "Show registrations"}
                </option>
            
            </select>

            <div className = "promoter-rankings">

                {busy ? <LoadingState title="Loading performance…" compact /> : error ? (
                    <div role="alert"><p>{error}</p><ActionButton onClick={() => { setLoading(true); setReload(value => value + 1) }}>Retry</ActionButton></div>
                ) : rankedPromoters.length === 0 ? <p className="promoter-leaderboard-empty">No promoters available.</p> : rankedPromoters.map((promoter,index) => {

                    const rank = index + 1
                    const rankColor =
                        !isManager ? "default" : rank === 1 ? "gold" :
                        rank === 2 ? "blue" :
                        rank === 3 ? "red" :
                        "default"
                    
                    const percentage = ((promoter.stats[sortBy] / highestValue) * 100)

                    return (
                        <div
                            key = {promoter.promoter_id}
                            className = {`promoter-ranking rank-${rankColor}`}
                        >
                            <span className = "promoter-rank-number">
                                {isManager ? String(rank).padStart(2, "0") : "YOU"}
                            </span>

                            <div className = "promoter-avatar">
                                {getInitials(promoter.name)}
                            </div>

                            <div className = "promoter-ranking-info">

                                <h3>{promoter.name}</h3>

                                <span>
                                    {promoter.stats.registrations} registrations
                                </span>
                                <div className = "promoter-progress-track">
                                    <div
                                        className = "promoter-progress-fill"
                                        style = {{ width: `${percentage}%`}}
                                    />
                                </div>
                            
                            </div>

                            <div className = "promoter-ranking-value">
                                    <strong>
                                        {promoter.stats[sortBy]}
                                    </strong>

                                    <span>
                                        {sortBy === "arrivals" ? "Arrivals" : "Registrations"}
                                    </span>
                            
                                </div>
                        
                        </div>
                    
                    )
                })}

            </div>

            <Link
                to = {isManager ? "/promoters" : "/guestlists"}
                className = "promoters-card-link"
            >
                {isManager ? "View all promoters" : "View your guestlist"}
                <ArrowRight size = {16}/>
            </Link>
        
        </div>
    )

}

export default TopPromotersCard