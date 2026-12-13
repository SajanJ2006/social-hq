import { Phone, Mail, Cake, Pencil, Trash2 } from "lucide-react"

import Modal from "./Modal";
import ActionButton from "./ActionButton";
import StatusBadge from "./StatusBadge";
import DataTable from "./DataTable";

import {getGuestStats, getGuestInitials, getGuestCategory} from "../utils/guestAnalytics";

function GuestProfileModal({
    guest,
    guestlists,
    events,
    onClose,
    onEdit,
    onDelete
}) {

    const stats = getGuestStats(guest, guestlists)

    const initials = getGuestInitials(guest)

    const category = getGuestCategory(stats.arrivals)

    const history = (guestlists ?? []).filter(
        entry => entry.person_id === guest.person_id
    )

    const canDelete = Boolean(onDelete) && history.length === 0

    const birthday = guest.birthday? new Date(`${guest.birthday}T00:00:00`).toLocaleDateString("en-US", {month: "long", day: "numeric", year: "numeric"}) : "Not provided"

    const columns = [
        {
            key: "event_name",
            label: "Event",
            render: entry => events.find(event => event.id === entry.event_id)?.name || entry.event_name
        },
        {
            key: "date_added",
            label: "Registered"
        },
        {
            key: "promoter_name",
            label: "Promoter"
        },
        {
            key: "status",
            label: "Status",
            render: entry => (
                <StatusBadge
                    status = {entry.status === "cancelled" ? "cancelled" : entry.arrived ? "arrived" : "registered"}
                />
            )
        }
    ]

return (
    <Modal
        isOpen = {true}
        onClose = {onClose}
        title = "Guest Profile"
        description = {`BLACKBOOK / Guest #${guest.person_id}`}
        size = "large"
    >

        <div className = "guest-profile">

            <div className = "guest-profile-header">

                <div className = "guest-avatar guest-avatar-large">
                    {initials}
                </div>

                <div>

                    <h2>{guest.fname} {guest.lname}</h2>

                    <p>{category}</p>

                </div>

            </div>

            <div className = "guest-profile-stats">

                <div>
                    <span>Registrations</span>
                    <strong>{stats.registrations ?? "—"}</strong>
                </div>

                <div>
                    <span>Arrivals</span>
                    <strong>{stats.arrivals ?? "—"}</strong>
                </div>

                <div>
                    <span>Conversion</span>
                    <strong>{stats.conversionRate === null ? "—" : `${stats.conversionRate}%`}</strong>
                </div>

            </div>

            <div className = "guest-profile-section">

                <h3>Contact Information</h3>

                <div className = "guest-contact-item">

                    <Phone size = {16} />

                    <span>{guest.phone || "Not provided"}</span>

                </div>

                <div className = "guest-contact-item">

                    <Mail size = {16} />

                    <span>{guest.email || "Not provided"}</span>

                </div>

                <div className = "guest-contact-item">

                    <Cake size = {16} />

                    <span>{birthday}</span>

                </div>

            </div>

            <div className = "guest-profile-section">

                <h3>Guest Notes</h3>

                <div className = "guest-profile-notes">

                    {guest.notes || "No notes have been added."}

                </div>

            </div>

            <div className = "guest-profile-section">

                <h3>Registration History</h3>

                <DataTable
                    columns = {columns}
                    rows = {history}
                    rowKey = "entry_id"
                    emptyMessage = {guestlists === null ? "Registration history not connected" : "No registration history"}
                    emptyDescription = {guestlists === null ? "Guestlist and check-in connections will provide this history." : "This guest has not registered for any events."}
                />

            </div>

            <div className = "form-actions">

                <ActionButton
                    variant = "danger"
                    icon = {Trash2}
                    disabled = {!canDelete}
                    onClick = {() => onDelete(guest)}
                >
                    Delete Guest
                </ActionButton>

                <ActionButton
                    icon = {Pencil}
                    onClick = {() => onEdit(guest)}
                >
                    Edit Profile
                </ActionButton>

            </div>

            {!canDelete && (
                <p className = "guest-delete-hint">
                    {!onDelete ? "Guest deletion is not connected yet." : "Guests with registration history cannot be deleted."}
                </p>
            )}

        </div>

    </Modal>
)
}

export default GuestProfileModal