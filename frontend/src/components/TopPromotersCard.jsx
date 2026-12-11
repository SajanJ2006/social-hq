import { useState } from "react"
import { Trophy, ArrowRight } from "lucide-react"
import { Link } from "react-router-dom"

const promoterData = [
    {
        id: 1,
        name: "Alex Jones",
        registrations: 650,
        arrivals: 338
    },
    {
        id: 2,
        name: "Micheal Finnogan",
        registrations: 502,
        arrivals: 202
    },
    {
        id: 3,
        name: "Jordan Chow",
        registrations: 800,
        arrivals: 180
    },
    {
        id: 4,
        name: "Ryan Patel",
        registrations: 700,
        arrivals: 155
    },
    {
        id: 5,
        name: "Sammy Willson",
        registrations: 380,
        arrivals: 120
    },
]

function TopPromotersCard() {

    const [sortBy, setSortBy] = useState("arrivals")

    const rankedPromoters = [...promoterData].sort((a, b) => b[sortBy] - a[sortBy])
    
    const highestValue = rankedPromoters[0]?.[sortBy] || 1
    
    const getInitials = (name) => {
        return name
            .split(" ")
            .map(word => word[0])
            .slice(0, 2)
            .join("")
            .toUpperCase()
    }

    return (
        <div className = "top-promoters-card">

            <div className = "promoters-card-header">

                <div className = "analytics-heading">
                    <h2>Top Promoters</h2>
                    <p>Individual promoter performance</p>
                </div>

                <div className = "promoters-trophy">
                    <Trophy size = {22}/>
                </div>
            </div>

            <select 
                className = "analytics-select"
                value = {sortBy}
                onChange = {(event) =>  setSortBy(event.target.value)}
            >
                <option value = "arrivals">
                    Rank by arrivals
                </option>

                <option value = "registrations">
                    Rank by registrations
                </option>
            
            </select>

            <div className = "promoter-rankings">

                {rankedPromoters.map((promoter,index) => {

                    const rank = index + 1
                    const rankColor =
                        rank === 1 ? "gold" :
                        rank === 2 ? "blue" :
                        rank === 3 ? "red" :
                        "default"
                    
                    const percentage = ((promoter[sortBy] / highestValue) * 100)

                    return (
                        <div
                            key = {promoter.id}
                            className = {`promoter-ranking rank-${rankColor}`}
                        >
                            <span className = "promoter-rank-number">
                                {String(rank).padStart(2, "0")}
                            </span>

                            <div className = "promoter-avatar">
                                {getInitials(promoter.name)}
                            </div>

                            <div className = "promoter-ranking-info">

                                <h3>{promoter.name}</h3>

                                <span>
                                    {promoter.registrations} registrations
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
                                        {promoter[sortBy]}                            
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
                to = "/promoters"
                className = "promoters-card-link"
            >
                View all promoters
                <ArrowRight size = {16}/>
            </Link>
        
        </div>
    )

}

export default TopPromotersCard