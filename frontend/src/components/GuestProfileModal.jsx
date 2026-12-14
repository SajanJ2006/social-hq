import { Phone, Mail, Cake, Pencil, Trash2 } from "lucide-react"

import Modal from "./Modal";
import ActionButton from "./ActionButton";
import StatusBadge from "./StatusBadge";
import DataTable from "./DataTable";
import LoadingState from "./LoadingState";

import {getGuestStats, getGuestInitials, getGuestCategory} from "../utils/guestAnalytics";

function GuestProfileModal({
    guest,
    history = null,
    loading = false,
    error = "",
    onRetry,
    onClose,
    onEdit,
    onDelete
}) {

    const stats = getGuestStats(guest)

    const initials = getGuestInitials(guest)

    const category = guest.category ?? getGuestCategory(stats.arrivals)

    const canDelete = Boolean(onDelete) && !loading && !error && history !== null && history.length === 0

    const birthday = guest.birthday? new Date(`${guest.birthday}T00:00:00`).toLocaleDateString("en-US", {month: "long", day: "numeric", year: "numeric"}) : "Not provided"

    const columns = [
        {
            key: "event_name",
            label: "Event",
            render: entry => entry.event_name
        },
        {
            key: "date_added",
            label: "Registered",
            render: entry => entry.date_added ?? "Not set"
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
                    status = {entry.status === "cancelled" ? "cancelled" : entry.arrived ? "arrived" : entry.status}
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

                {loading ? <LoadingState title="Loading registration history…" compact /> : error ?
                    <div role="alert"><p>{error}</p><ActionButton onClick={onRetry}>Retry history</ActionButton></div> : <DataTable
                    columns = {columns}
                    rows = {history ?? []}
                    rowKey = "entry_id"
                    emptyMessage = "No registration history"
                    emptyDescription = "This guest has not registered for any events."
                />}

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
                    {!onDelete ? "Guest deletion is unavailable." : loading || error ? "Registration history must load before deleting this guest." : "Guests with registration history cannot be deleted."}
                </p>
            )}

        </div>

    </Modal>
)
}

export default GuestProfileModal