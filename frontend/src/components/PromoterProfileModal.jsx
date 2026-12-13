import { Phone, Mail, Pencil, Trash2 } from "lucide-react";

import Modal from "./Modal";
import ActionButton from "./ActionButton";
import DataTable from "./DataTable";

import {
    getPromoterStats,
    getPromoterEventHistory
} from "../utils/promoterAnalytics";

function PromoterProfileModal({
    promoter,
    guestlists,
    events,
    onClose,
    onEdit,
    onDelete
}) {

    const stats = getPromoterStats(promoter, guestlists)

    const history = getPromoterEventHistory(promoter, guestlists, events)

    const canDelete = !guestlists.some(entry => entry.promoter_id === promoter.promoter_id)

    const initials = promoter.name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map(name => name[0])
        .join("")
        .toUpperCase()

    const columns = [
        {
            key: "event_name",
            label: "Event"
        },
        {
            key: "event_date",
            label: "Date"
        },
        {
            key: "registrations",
            label: "Booked"
        },
        {
            key: "arrivals",
            label: "Arrived"
        },
        {
            key: "attendance",
            label: "Attendance"
        },
        {
            key: "conversionRate",
            label: "Conversion",
            render: event => `${event.conversionRate}%`
        }
    ]

    return (
        <Modal
            isOpen = {true}
            onClose = {onClose}
            title = "Promoter Profile"
            description = {`SOCIAL HQ / Promoter #${promoter.promoter_id}`}
            size = "large"
        >

            <div className = "guest-profile">

                <div className = "guest-profile-header">

                    <div className = "guest-avatar guest-avatar-large">
                        {initials}
                    </div>

                    <div>

                        <h2>{promoter.name}</h2>

                        <p>{promoter.alias || "Promoter"}</p>

                    </div>

                </div>

                <div className = "guest-profile-stats promoter-profile-stats">

                    <div>
                        <span>Registrations</span>
                        <strong>{stats.registrations}</strong>
                    </div>

                    <div>
                        <span>Arrivals</span>
                        <strong>{stats.arrivals}</strong>
                    </div>

                    <div>
                        <span>Attendance</span>
                        <strong>{stats.attendance}</strong>
                    </div>

                    <div>
                        <span>Conversion</span>
                        <strong>{stats.conversionRate}%</strong>
                    </div>

                </div>

                <div className = "guest-profile-section">

                    <h3>Contact Information</h3>

                    <div className = "guest-contact-item">

                        <Phone size = {16} />

                        <span>
                            {promoter.phone || "Not provided"}
                        </span>

                    </div>

                    <div className = "guest-contact-item">

                        <Mail size = {16} />

                        <span>
                            {promoter.email || "Not provided"}
                        </span>

                    </div>

                </div>

                <div className = "guest-profile-section">

                    <h3>Event Performance History</h3>

                    <DataTable
                        columns = {columns}
                        rows = {history}
                        rowKey = "event_id"
                        emptyMessage = "No event history"
                        emptyDescription = "This promoter has not registered guests for any events."
                    />

                </div>

                <div className = "form-actions">

                    <ActionButton
                        variant = "danger"
                        icon = {Trash2}
                        disabled = {!canDelete}
                        onClick = {() => onDelete(promoter)}
                    >
                        Delete Promoter
                    </ActionButton>

                    <ActionButton
                        icon = {Pencil}
                        onClick = {() => onEdit(promoter)}
                    >
                        Edit Profile
                    </ActionButton>

                </div>

                {!canDelete && (
                    <p className = "guest-delete-hint">
                        Promoters with registration history cannot be deleted.
                    </p>
                )}

            </div>

        </Modal>
    )
}

export default PromoterProfileModal