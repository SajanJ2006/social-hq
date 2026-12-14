import { useState } from "react";

import {Plus, Building2, Users, Armchair, LayoutGrid} from "lucide-react";

import { useData } from "../context/DataContext";
import { useAuth } from "../context/AuthContext";
import { ROLES } from "../config/permissions";

import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import ActionButton from "../components/ActionButton";
import SearchBar from "../components/SearchBar";
import EmptyState from "../components/EmptyState";
import ConfirmDialog from "../components/ConfirmDialog";

import VenueCard from "../components/VenueCard";
import VenueFormModal from "../components/VenueFormModal";
import VenueProfileModal from "../components/VenueProfileModal";
import VenueTableFormModal from "../components/VenueTableFormModal";

function Venues() {

    const { user } = useAuth()

    const { venues, setVenues, venueTables, setVenueTables, events, setEvents, staff } = useData()

    const canManageVenues = user?.role === ROLES.MANAGER

    const [search, setSearch] = useState("")

    const [isCreateOpen, setIsCreateOpen] = useState(false)

    const [selectedVenueID, setSelectedVenueID] = useState(null)

    const [editingVenue, setEditingVenue] = useState(null)

    const [deletingVenue, setDeletingVenue] = useState(null)

    const [tableForm, setTableForm] = useState(null)

    const [deletingTable, setDeletingTable] = useState(null)

    const selectedVenue = venues.find(venue => venue.venue_id === selectedVenueID)

    const totalVenues = venues.length

    const totalCapacity = venues.reduce((total, venue) => total + venue.capacity, 0)

    const totalTables = venueTables.length

    const totalSeats = venueTables.reduce((total, table) => total + table.seats, 0)

    const filteredVenues = venues.filter(venue => {

        const query = search.trim().toLowerCase()

        return venue.venue_name.toLowerCase().includes(query) || venue.address.toLowerCase().includes(query)
    })

    function hasDuplicateVenue(name, excludedID = null) {

        return venues.some(venue => venue.venue_id !== excludedID && venue.venue_name.toLowerCase() === name.toLowerCase())
    }

    function handleCreateVenue(formData) {

        if (!canManageVenues) return

        if (hasDuplicateVenue(formData.venue_name)) {

            alert("A venue with this name already exists.")

            return
        }

        const newID = Math.max(0, ...venues.map(venue => venue.venue_id)) + 1

        setVenues(previous => [...previous,{...formData, venue_id: newID}])

        setIsCreateOpen(false)

        setSearch("")
    }

    function handleEditVenue(venue) {

        if (!canManageVenues) return

        setSelectedVenueID(null)

        setEditingVenue(venue)
    }

    function handleUpdateVenue(formData) {

        if (!canManageVenues || !editingVenue) return

        const venueID = editingVenue.venue_id

        const previousName = editingVenue.venue_name

        if (hasDuplicateVenue(formData.venue_name, venueID)) {

            alert("Another venue already uses this name.")

            return
        }

        const existingSeats = venueTables.filter(table => table.venue_id === venueID).reduce((total, table) => total + table.seats, 0)

        if (formData.capacity < existingSeats) {

            alert("Venue capacity cannot be lower than its total VIP seating capacity.")

            return
        }

        setVenues(previous =>
            previous.map(venue =>
                venue.venue_id === venueID
                    ? {
                        ...venue,
                        ...formData
                    }
                    : venue
            )
        )

        setEvents(previous =>
            previous.map(event =>
                event.venue === previousName
                    ? {
                        ...event,
                        venue: formData.venue_name
                    }
                    : event
            )
        )

        setEditingVenue(null)

        setSelectedVenueID(venueID)
    }

    function handleRequestDeleteVenue(venue) {

        if (!canManageVenues) return

        if (staff.some(member => member.venue_id === deletingVenue.venue_id)) {
            alert("Reassign all staff members before deleting this venue.")
            return
        }

        setSelectedVenueID(null)

        setDeletingVenue(venue)
    }

    function handleDeleteVenue() {

        if (!canManageVenues || !deletingVenue) return

        const hasEvents = events.some(event => event.venue === deletingVenue.venue_name)

        const hasTables = venueTables.some(table => table.venue_id === deletingVenue.venue_id)

        const hasStaff = staff.some(member => member.venue_id === deletingVenue.venue_id)

        if (hasEvents || hasTables || hasStaff) {

            alert("This venue cannot be deleted because it has associated events or tables.")

            setDeletingVenue(null)

            return
        }

        setVenues(previous =>
            previous.filter(
                venue => venue.venue_id !== deletingVenue.venue_id
            )
        )

        setDeletingVenue(null)
    }

    function handleAddTable(venue) {

        if (!canManageVenues) return

        setSelectedVenueID(null)

        setTableForm({
            venue: venue,
            table: null
        })
    }

    function handleEditTable(table) {

        if (!canManageVenues) return

        const venue = venues.find(venue => venue.venue_id === table.venue_id)

        if (!venue) return

        setSelectedVenueID(null)

        setTableForm({
            venue: venue,
            table: table
        })
    }

    function handleCloseTableForm() {

        if (!tableForm) return

        setSelectedVenueID(tableForm.venue.venue_id)

        setTableForm(null)
    }

    function handleSaveTable(formData) {

        if (!canManageVenues || !tableForm) return

        const venueID = tableForm.venue.venue_id

        const isEditing = tableForm.table !== null

        const duplicateTable = venueTables.some(table =>table.venue_id === venueID && table.table_no === formData.table_no && (!isEditing || table.table_no !== tableForm.table.table_no)
        )

        if (duplicateTable) {

            alert("This table number already exists at this venue.")

            return
        }

        const existingSeats = venueTables
            .filter(table =>
                table.venue_id === venueID &&
                (
                    !isEditing ||
                    table.table_no !== tableForm.table.table_no
                )
            )
            .reduce((total, table) => total + table.seats, 0)

        if (existingSeats + formData.seats > tableForm.venue.capacity) {

            alert("Total VIP seating cannot exceed the venue capacity.")

            return
        }

        if (isEditing) {

            setVenueTables(previous =>
                previous.map(table =>
                    table.venue_id === venueID &&
                    table.table_no === tableForm.table.table_no
                        ? {
                            ...table,
                            ...formData
                        }
                        : table
                )
            )

        } else {

            setVenueTables(previous => [
                ...previous,
                formData
            ])
        }

        handleCloseTableForm()
    }

    function handleRequestDeleteTable(table) {

        if (!canManageVenues) return

        setSelectedVenueID(null)

        setDeletingTable(table)
    }

    function handleCancelDeleteTable() {

        if (!deletingTable) return

        setSelectedVenueID(deletingTable.venue_id)

        setDeletingTable(null)
    }

    function handleDeleteTable() {

        if (!canManageVenues || !deletingTable) return

        setVenueTables(previous => previous.filter(table => !(table.venue_id === deletingTable.venue_id && table.table_no === deletingTable.table_no)))

        setSelectedVenueID(deletingTable.venue_id)

        setDeletingTable(null)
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
                        onClick = {() => setIsCreateOpen(true)}
                    >
                        Add Venue
                    </ActionButton>
                )}

            </PageHeader>

            <div className = "dashboard-stats">

                <StatCard
                    title = "Total Venues"
                    value = {totalVenues}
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
                    value = {totalTables}
                    description = "Configured tables"
                    icon = {LayoutGrid}
                    color = "#ffd230"
                />

                <StatCard
                    title = "VIP Seating"
                    value = {totalSeats}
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

                        {filteredVenues.length} of {totalVenues} venues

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
                        actionLabel = {canManageVenues ? "Add Venue" : undefined}
                        actionIcon = {Plus}
                        onAction = {
                            canManageVenues
                                ? () => setIsCreateOpen(true)
                                : undefined
                        }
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

            {isCreateOpen && (
                <VenueFormModal
                    isOpen = {true}
                    onClose = {() => setIsCreateOpen(false)}
                    onSubmit = {handleCreateVenue}
                />
            )}

            {selectedVenue && (
                <VenueProfileModal
                    venue = {selectedVenue}
                    venueTables = {venueTables}
                    events = {events}
                    staff = {staff}
                    onClose = {() => setSelectedVenueID(null)}
                    onEdit = {handleEditVenue}
                    onDelete = {handleRequestDeleteVenue}
                    onAddTable = {handleAddTable}
                    onEditTable = {handleEditTable}
                    onDeleteTable = {handleRequestDeleteTable}
                />
            )}

            {editingVenue && (
                <VenueFormModal
                    key = {editingVenue.venue_id}
                    isOpen = {true}
                    venue = {editingVenue}
                    onClose = {() => setEditingVenue(null)}
                    onSubmit = {handleUpdateVenue}
                />
            )}

            {tableForm && (
                <VenueTableFormModal
                    isOpen = {true}
                    venue = {tableForm.venue}
                    table = {tableForm.table}
                    onClose = {handleCloseTableForm}
                    onSubmit = {handleSaveTable}
                />
            )}

            <ConfirmDialog
                isOpen = {deletingVenue !== null}
                onClose = {() => setDeletingVenue(null)}
                onConfirm = {handleDeleteVenue}
                title = "Delete Venue"
                message = {`Are you sure you want to delete ${deletingVenue?.venue_name}? This action cannot be undone.`}
                confirmLabel = "Delete Venue"
                variant = "danger"
            />

            <ConfirmDialog
                isOpen = {deletingTable !== null}
                onClose = {handleCancelDeleteTable}
                onConfirm = {handleDeleteTable}
                title = "Delete VIP Table"
                message = {`Are you sure you want to delete Table ${deletingTable?.table_no}? This action cannot be undone.`}
                confirmLabel = "Delete Table"
                variant = "danger"
            />

        </div>
    )
}

export default Venues