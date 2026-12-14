import { useState } from "react";

import {Plus, Building2, Users, Armchair, LayoutGrid} from "lucide-react";

import useDirectory from '../hooks/useDirectory';
import useDeletion from '../hooks/useDeletion';
import { loadVenueDirectory } from '../api/directories';
import { deleteVenue, deleteTable } from '../api/deletions';
import LoadingState from '../components/LoadingState';
import { useAuth } from "../context/AuthContext";
import { ROLES } from "../config/permissions";

import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import ActionButton from "../components/ActionButton";
import SearchBar from "../components/SearchBar";
import EmptyState from "../components/EmptyState";
import ConfirmDialog from "../components/ConfirmDialog";

import VenueCard from "../components/VenueCard";
import VenueProfileModal from "../components/VenueProfileModal";

const emptyDirectory = { venues: [], staff: [], events: [], venueTables: [] };

function Venues() {

    const { user, request } = useAuth()
    const [selectedVenueID, setSelectedVenueID] = useState(null)

    const directory = useDirectory(request, loadVenueDirectory, emptyDirectory)
    const { venues, venueTables, events, staff } = directory.data
    const unavailable = directory.loading || Boolean(directory.error)
    const venueDeletion = useDeletion(venue => deleteVenue(request, venue), venue => {
        directory.setData(previous => ({ ...previous, venues: previous.venues.filter(row => row.venue_id !== venue.venue_id) }))
        setSelectedVenueID(null)
    })
    const tableDeletion = useDeletion(table => deleteTable(request, table), table => {
        directory.setData(previous => ({ ...previous, venueTables: previous.venueTables.filter(row => !(row.venue_id === table.venue_id && row.table_no === table.table_no)) }))
        setSelectedVenueID(table.venue_id)
    })

    const canManageVenues = user?.roles?.includes(ROLES.MANAGER)

    const [search, setSearch] = useState("")

    const selectedVenue = venues.find(venue => venue.venue_id === selectedVenueID)

    const totalVenues = venues.length

    const totalCapacity = venues.reduce((total, venue) => total + venue.capacity, 0)

    const totalTables = venueTables.length

    const totalSeats = venueTables.reduce((total, table) => total + table.seats, 0)

    const filteredVenues = venues.filter(venue => {

        const query = search.trim().toLowerCase()

        return venue.venue_name.toLowerCase().includes(query) || venue.address.toLowerCase().includes(query)
    })

    function handleRequestDeleteVenue(venue) {
        if (!canManageVenues) return
        setSelectedVenueID(null)
        venueDeletion.open(venue)
    }
    function handleRequestDeleteTable(table) {
        if (!canManageVenues) return
        setSelectedVenueID(null)
        tableDeletion.open(table)
    }

    return (
        <div className = "management-page venues-page">

            <PageHeader
                title = "Venues"
                description = "Manage your spaces. Control your capacity."
            >

                {canManageVenues && (
                    <ActionButton
                        icon = {Plus}
                        disabled = {true}
                    >
                        Add Venue
                    </ActionButton>
                )}

            </PageHeader>

            <p className="guest-delete-hint">Venue and table creation and editing are not connected yet.</p>
            {directory.loading && <LoadingState title="Loading venues…" />}
            {directory.error && <div role="alert"><p>{directory.error}</p><ActionButton onClick={directory.retry}>Retry</ActionButton></div>}
            <div className = "dashboard-stats">

                <StatCard
                    title = "Total Venues"
                    value = {unavailable ? "—" : totalVenues}
                    description = "Registered venues"
                    icon = {Building2}
                    color = "#397bff"
                />

                <StatCard
                    title = "Total Capacity"
                    value = {totalCapacity.toLocaleString()}
                    description = "Combined venue capacity"
                    icon = {Users}
                    color = "#ff334b"
                />

                <StatCard
                    title = "VIP Tables"
                    value = {unavailable ? "—" : totalTables}
                    description = "Configured tables"
                    icon = {LayoutGrid}
                    color = "#ffd230"
                />

                <StatCard
                    title = "VIP Seating"
                    value = {unavailable ? "—" : totalSeats}
                    description = "Total available VIP seats"
                    icon = {Armchair}
                    color = "#4ade80"
                />

            </div>

            <div className = "management-panel">

                <div className = "management-panel-header">

                    <div className = "analytics-heading">

                        <h2>Venue Directory</h2>

                        <p>
                            Manage your venues, capacity and VIP table configurations.
                        </p>

                    </div>

                    <span className = "management-record-count">

                        {unavailable ? "—" : `${filteredVenues.length} of ${totalVenues} venues`}

                    </span>

                </div>

                <div className = "management-toolbar">

                    <SearchBar
                        value = {search}
                        onChange = {setSearch}
                        placeholder = "Search venues..."
                    />

                </div>

                {filteredVenues.length === 0 ? (

                    <EmptyState
                        icon = {Building2}
                        title = "No venues found"
                        description = "Try changing your search or add a new venue."
                        actionLabel = {undefined}
                        actionIcon = {Plus}

                    />

                ) : (

                    <div className = "venue-directory-grid">

                        {filteredVenues.map(venue => (

                            <VenueCard
                                key = {venue.venue_id}
                                venue = {venue}
                                venueTables = {venueTables}
                                onClick = {
                                    venue => setSelectedVenueID(venue.venue_id)
                                }
                            />

                        ))}

                    </div>

                )}

            </div>

            {selectedVenue && (
                <VenueProfileModal
                    venue = {selectedVenue}
                    venueTables = {venueTables}
                    events = {events}
                    staff = {staff}
                    onClose = {() => setSelectedVenueID(null)}
                    onDelete = {handleRequestDeleteVenue}
                    onDeleteTable = {handleRequestDeleteTable}
                />
            )}

            <ConfirmDialog isOpen={venueDeletion.target !== null} onClose={venueDeletion.close} onConfirm={venueDeletion.confirm}
                title="Delete Venue" confirmLabel="Delete Venue"
                message={`Delete ${venueDeletion.target?.venue_name || "this venue"}? Linked events, staff, tables or reservations prevent deletion.`}
                loading={venueDeletion.pending} error={venueDeletion.error} />
            <ConfirmDialog isOpen={tableDeletion.target !== null} onClose={tableDeletion.close} onConfirm={tableDeletion.confirm}
                title="Delete VIP Table" confirmLabel="Delete Table"
                message={`Delete Table ${tableDeletion.target?.table_no ?? ""}? Tables with reservations cannot be deleted.`}
                loading={tableDeletion.pending} error={tableDeletion.error} />

        </div>
    )
}

export default Venues