import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer} from 'recharts'
import { useState } from 'react'


const eventData = [
    {
        date: "Nov 20",
        registrations: 380,
        arrivals: 145
    },
    {
        date: "Nov 21",
        registrations: 490,
        arrivals: 182
    },
    {
        date: "Nov 27",
        registrations: 320,
        arrivals: 124
    },
    {
        date: "Nov 28",
        registrations: 560,
        arrivals: 210
    },
    {
        date: "Dec 4",
        registrations: 420,
        arrivals: 169
    },
    {
        date: "Dec 5",
        registrations: 510,
        arrivals: 195
    },
]

function EventPerformanceChart() {

    const [eventRange, setEventRange] = useState("6")

    const filteredData = eventData.slice(
        -Number(eventRange)
    )

    const totalRegistrations = filteredData.reduce(
        (total, event) => total + event.registrations, 
        0
    )

    const totalArrivals = filteredData.reduce(
        (total, event) => total + event.arrivals, 
    0
)

    const conversionRate = totalRegistrations > 0 
    ? (totalArrivals / totalRegistrations) * 100 
    : 0

    return (
        <div className = "event-performance-card">
            

            <div className = "analytics-header">

                <div className = "analytics-heading">
                    <h2>Event Performance</h2>
                    <p>Guestlist registrations vs. actual arrivals</p>
                </div>

                <select
                    className = "analytics-select"
                    value = {eventRange}
                    onChange = {(event) => setEventRange(event.target.value)}
                >
                    <option value = "6">Last 6 events</option>
                    <option value = "4">Last 4 events</option>
                    <option value = "2">Last 2 events</option>
                </select>
            </div>

            <div className = "chart-legend">

                <div className = "chart-legend-item">
                    <span className = "legend-dot legend-red"/>
                    Registrations
                </div>

                <div className = "chart-legend-item">
                    <span className = "legend-dot legend-blue"/>
                    Arrivals
                </div>
            </div>

            <div className = "event-chart">

                <ResponsiveContainer width = "100%" height = "100%">

                    <BarChart 
                        data = {filteredData}
                        margin = {{top: 10, right:10, left: -15, bottom: 0}}
                        barGap = {6}
                    >

                        <CartesianGrid
                            stroke = "#29292e"
                            strokeDasharray = "4 4"
                            vertical = {false}
                        />

                        <XAxis 
                            dateKey = "date"
                            stoke = "#a1a1aa"
                            fontSize = {12}
                            tickLine = {false}
                            axisLine = {false}
                            tickMargin = {12}
                        />

                        <YAxis 
                            stroke = "#a1a1aa"
                            fontSize = {12}
                            tickLine = {false}
                            axisLine = {false}
                            allowDecimals = {false}
                        />

                        <Tooltip 
                            cursor = {{ fill: "rgba(255, 255, 255, 0.04)", stroke: "none"}}
                            contentStyle ={{
                            backgroundColor: "#141416",
                            border: "1px solid #29292e",
                            borderRadius: "8px",
                            color: "#f5f5f7"
                            }}
                            labelStyle = {{
                                color: "#f5f5f7",
                                fontWeight: 600
                            }}
                        />

                        <Bar
                            dataKey = "registrations"
                            name = "Registrations"
                            fill = "#ff334b"
                            radius = {[4, 4, 0, 0]}
                            maxBarSize = {36}
                        />
                        <Bar
                            dataKey = "arrivals"
                            name = "Arrivals"
                            fill = "#397bff"
                            radius = {[4, 4, 0, 0]}
                            maxBarSize = {36}
                        />
                        
                    </BarChart>

                </ResponsiveContainer>

            </div>

            <div className = "analytics-summary">

                <div className = "analytics-stat">
                    <span>Total Registrations</span>
                    <strong className = "analytics-red">
                        {totalRegistrations.toLocaleString()}
                    </strong>
                </div>

                <div className = "analytics-stat">
                    <span>Total Arrivals</span>
                    <strong className = "analytics-blue">
                        {totalArrivals.toLocaleString()}
                    </strong>
                </div>

                <div className = "analytics-stat">
                    <span>Conversion Rate</span>
                    <strong className = "analytics-yellow">
                        {conversionRate.toFixed(1)}%
                    </strong>
                </div>
            </div>

        </div>
    )
}

export default EventPerformanceChart