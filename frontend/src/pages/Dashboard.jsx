import PageHeader from "../components/PageHeader"
import StatCard from "../components/StatCard"
import NextEventCard from "../components/NextEventCard"
import { Users } from "lucide-react"

function Dashboard () {
    return (
        <div className = "dashboard">
            <PageHeader
                title = "Command Center"
                description = {"Your nightlife operations, at a glance."}
            />
            <StatCard
                title = "Total Guests"
                value = "2,846"
                description = "Registered Guests"
                icon = {Users}
                color = "blue"
            />
            <NextEventCard
                name = "Friday Night Social"
                date = "Friday, December 11"
                venue = "LIV"
                registrations = {325}
                target = {550}
            />
            
        </div>
    )
}

export default Dashboard