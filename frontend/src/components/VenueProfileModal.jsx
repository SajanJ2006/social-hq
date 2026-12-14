import { eventTypeLabel, eventStatusLabel, eventStatusClass } from '../config/events';
import { MapPin, Plus, Pencil, Trash2 } from "lucide-react";

import Modal from "./Modal";
import ActionButton from "./ActionButton";
import DataTable from "./DataTable";
import StatusBadge from "./StatusBadge";

function VenueProfileModal({venue, venueTables, events, staff, onClose, onEdit, onDelete, onAddTable, onEditTable, onDeleteTable}) {

    const tables = venueTables.filter(table => table.venue_id === venue.venue_id).sort((a, b) => a.table_no - b.table_no)

    const venueEvents = events.filter(event => event.Venue_id === venue.venue_id)

    const totalSeats = tables.some(table => table.seats == null) ? "—" : tables.reduce((total, table) => total + table.seats, 0)

    const assignedStaff = staff.filter(member => member.venue_id === venue.venue_id)

    const canDelete = venueEvents.length === 0 && tables.length === 0 && assignedStaff.length === 0

    const tableColumns = [
        {
            key: "table_no",
            label: "Table",
            render: table => `Table ${table.table_no}`
        },
        {
            key: "section",
            label: "Section",
            render: table => table.section == null ? "—" : `Section ${table.section}`
        },
        {
            key: "seats",
            label: "Seats",
            render: table => table.seats ?? "—"
        },
        {
            key: "actions",
            label: "Actions",
            render: table => (
                <div className = "table-row-actions">

                    <button
                        type = "button"
                        className = "table-action-button"
                        title = "Edit table"
                        aria-label = {`Edit table ${table.table_no}`}
                        disabled = {!onEditTable}
                        onClick = {() => onEditTable?.(table)}
                    >
                        <Pencil size = {16} />
                    </button>

                    <button
                        type = "button"
                        className = "table-action-button danger"
                        title = "Delete table"
                        aria-label = {`Delete table ${table.table_no}`}
                        onClick = {() => onDeleteTable(table)}
                    >
                        <Trash2 size = {16} />
                    </button>

                </div>
            )
        }
    ]

    const eventColumns = [
        {
            key: "Event_name",
            label: "Event"
        },
        {
            key: "Event_date",
            label: "Date"
        },
        {
            key: "Event_type",
            label: "Genre",
            render: event => eventTypeLabel(event.Event_type)
        },
        {
            key: "status",
            label: "Status",
            render: event => (
                <StatusBadge status = {eventStatusClass(event.status)} label={eventStatusLabel(event.status)} />
            )
        }
    ]

    return (
        <Modal
            isOpen = {true}
            onClose = {onClose}
            title = "Venue Profile"
            description = {`SOCIAL HQ / Venue #${venue.venue_id}`}
            size = "large"
        >

            <div className = "guest-profile">

                <div className = "venue-profile-heading">

                    <h2>{venue.venue_name}</h2>

                    <div className = "venue-card-address">

                        <MapPin size = {16} />

                        <span>{venue.address}</span>

                    </div>

                </div>

                <div className = "guest-profile-stats">

                    <div>
                        <span>Capacity</span>
                        <strong>{venue.capacity ?? "—"}</strong>
                    </div>

                    <div>
                        <span>VIP Tables</span>
                        <strong>{tables.length}</strong>
                    </div>

                    <div>
                        <span>VIP Seats</span>
                        <strong>{totalSeats}</strong>
                    </div>

                </div>

                <div className = "guest-profile-section">

                    <div className = "management-panel-header">

                        <h3>VIP Table Management</h3>

                        <ActionButton
                            icon = {Plus}
                            disabled = {!onAddTable}
                        onClick = {() => onAddTable?.(venue)}
                        >
                            Add Table
                        </ActionButton>

                    </div>

                    <DataTable
                        columns = {tableColumns}
                        rows = {tables}
                        rowKey = "table_no"
                        emptyMessage = "No tables configured"
                        emptyDescription = "Add a VIP table to get started."
                    />

                </div>

                <div className = "guest-profile-section">

                    <h3>Associated Events</h3>

                    <DataTable
                        columns = {eventColumns}
                        rows = {venueEvents}
                        rowKey = "Event_id"
                        emptyMessage = "No associated events"
                        emptyDescription = "Events held at this venue will appear here."
                    />

                </div>

                <div className = "form-actions">

                    <ActionButton
                        variant = "danger"
                        icon = {Trash2}
                        disabled = {!canDelete}
                        onClick = {() => onDelete(venue)}
                    >
                        Delete Venue
                    </ActionButton>

                    <ActionButton
                        icon = {Pencil}
                        disabled = {!onEdit}
                        onClick = {() => onEdit?.(venue)}
                    >
                        Edit Venue
                    </ActionButton>

                </div>

                {!canDelete && (
                    <p className = "guest-delete-hint">
                        This venue cannot be deleted while it has associated events, VIP tables, or assigned staff.
                    </p>
                )}

            </div>

        </Modal>
    )
}

export default VenueProfileModal