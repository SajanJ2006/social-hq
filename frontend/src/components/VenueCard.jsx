import { MapPin, ArrowUpRight } from "lucide-react";

const venueColors = ["#397bff", "#ff334b", "#ffd230", "#4ade80"]

function VenueCard({ venue, venueTables, onClick }) {
    
    const tables = venueTables.filter(table => table.venue_id === venue.venue_id)

    const color = venueColors[(venue.venue_id - 1) % venueColors.length]

    return (
        <button
            type = "button"
            className = "venue-card"
            onClick = {() => onClick(venue)}
        >
            <div className = "venue-card-banner">

                <h2 style = {{color: color}}>
                    {venue.venue_name}
                </h2>

                <span>VENUE OPERATIONS</span>
            </div>

            <div
                className = "venue-card-stripe"
                style = {{backgroundColor: color}}
            />

            <div className = "venue-card-body">

                <div className = "venue-card-address">

                    <MapPin size = {15} />
                    
                    <span>{venue.address}</span>

                </div>

                <div className = "venue-card-stats">

                    <div>
                        <span>Capacity</span>

                        <strong>{venue.capacity ?? "—"}</strong>

                    </div>

                    <div>

                        <span>VIP Tables</span>
                        
                        <strong>{tables.length}</strong>

                    </div>
                </div>

                <div className = "venue-card-footer">

                    <span>Manage Venue</span>

                    <ArrowUpRight size = {18} />
                </div>
            </div>
        </button>
    )
}

export default VenueCard