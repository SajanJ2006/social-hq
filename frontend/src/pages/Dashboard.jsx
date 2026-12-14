import PageHeader from "../components/PageHeader"
import StatCard from "../components/StatCard"
import NextEventCard from "../components/NextEventCard"
import { Users, CalendarDays, Megaphone, Building2} from 'lucide-react'
import EventPerformanceChart from "../components/EventPerformanceChart"
import TopPromotersCard from "../components/TopPromotersCard"
import UpcomingEventsTable from "../components/UpcomingEventsTable"

function Dashboard () {
    return (
        <div className = "dashboard">
            <PageHeader
                title = "Command Center"
                description = {"Your nightlife operations, at a glance."}
            />
            <p className="guest-delete-hint">Overview totals, event information and event charts still show demo data.</p>
            <NextEventCard
                name = "Friday Night Social"
                date = "Friday, December 11"
                venue = "LIV"
                registrations = {325}
                target = {550}
            />

            <div className = "dashboard-stats">

            <StatCard
                title = "Total Guests"
                value = "2,846"
                description = "Registered Guests"
                icon = {Users}
                color = "blue"
            />

            <StatCard
                title = "Upcoming Events"
                value = "8"
                description = "Scheduled Events"
                icon = {CalendarDays}
                color = "red"
            />

            <StatCard
                title = "Total Promoters"
                value = "12"
                description = "Promoter network"
                icon = {Megaphone}
                color = "yellow"
            />

            <StatCard
                title = "Total Venues"
                value = "3"
                description = "Managed locations"
                icon = {Building2}
                color = "blue"
            />
            </div>
            
            <div className = "dashboard-analytics-grid">
                
                <EventPerformanceChart />
                
                <TopPromotersCard />
            
            
            </div>

            <UpcomingEventsTable />
            
            
        </div>
    )
}

export default Dashboard