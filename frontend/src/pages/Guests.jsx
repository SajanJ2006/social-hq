import { useState } from "react";
import { Plus, LayoutGrid, List, ArrowUpRight } from "lucide-react";

import { useData } from "../context/DataContext";
import { useAuth } from "../context/AuthContext";
import { ROLES } from "../config/permissions";

import PageHeader from "../components/PageHeader";
import ActionButton from "../components/ActionButton";
import SearchBar from "../components/SearchBar";
import DataTable from "../components/DataTable";
import EmptyState from "../components/EmptyState";
import ConfirmDialog from "../components/ConfirmDialog";

import GuestCard from "../components/GuestCard";
import GuestFormModal from "../components/GuestFormModal";
import GuestProfileModal from "../components/GuestProfileModal";
import UpcomingBirthdays from "../components/UpcomingBirthdays";

import {
    getGuestStats,
    getGuestCategory,
    getUpcomingBirthdays
} from "../utils/guestAnalytics";

function Guests() {

    const { user } = useAuth()

    const {
        guests,
        setGuests,
        guestlists,
        setGuestLists,
        events
    } = useData()

    const canManageGuests = user?.role === ROLES.MANAGER

    const [search, setSearch] = useState("")

    const [view, setView] = useState("grid")

    const [isCreateOpen, setIsCreateOpen] = useState(false)

    const [selectedGuestID, setSelectedGuestID] = useState(null)

    const [editingGuest, setEditingGuest] = useState(null)

    const [deletingGuest, setDeletingGuest] = useState(null)

    const selectedGuest = guests.find(guest => guest.person_id === selectedGuestID)
    
    const totalGuests = guests.length

    const attendedGuests = guests.filter(guest => getGuestStats(guest, guestlists).arrivals > 0).length

    const returningGuests = guests.filter(guest => getGuestStats(guest, guestlists).arrivals >= 2).length

    const upcomingBirthdays = getUpcomingBirthdays(guests).length

    const filteredGuests = guests.filter(guest => {

        const query = search.trim().toLowerCase()

        const fullName = `${guest.fname} ${guest.lname}`.toLowerCase()

        const phone = guest.phone || ""

        const email = (guest.email || "").toLowerCase()

        const phoneQuery = query.replace(/\D/g, "")

        return fullName.includes(query) || email.includes(query) || (phoneQuery.length > 0 && phone.includes(phoneQuery))
    })

    function handleCreateGuest(formData) {

        if (!canManageGuests) return

        const duplicate = guests.some(
            guest => guest.phone === formData.phone
        )

        if (duplicate) {

            alert("A guest with this phone number already exists.")

            return
        }

        const newID = Math.max(
            0,
            ...guests.map(guest => guest.person_id)
        ) + 1

        const newGuest = {
            ...formData,
            person_id: newID
        }

        setGuests(previous => [
            ...previous,
            newGuest
        ])

        setIsCreateOpen(false)

        setSearch("")
    }

    function handleEditGuest(guest) {

        if (!canManageGuests) return

        setSelectedGuestID(null)

        setEditingGuest(guest)
    }

    function handleUpdateGuest(formData) {

        if (!canManageGuests || !editingGuest) return

        const duplicate = guests.some(
            guest =>
                guest.phone === formData.phone &&
                guest.person_id !== editingGuest.person_id
        )

        if (duplicate) {

            alert("This phone number belongs to another guest.")

            return
        }

        const personID = editingGuest.person_id

        setGuests(previous =>
            previous.map(guest =>
                guest.person_id === personID
                    ? {
                        ...guest,
                        ...formData
                    }
                    : guest
            )
        )

        setGuestLists(previous =>
            previous.map(entry =>
                entry.person_id === personID
                    ? {
                        ...entry,
                        fname: formData.fname,
                        lname: formData.lname,
                        phone: formData.phone,
                        guest_name: `${formData.fname} ${formData.lname}`
                    }
                    : entry
            )
        )

        setEditingGuest(null)

        setSelectedGuestID(personID)
    }

    function handleRequestDelete(guest) {

        if (!canManageGuests) return

        setSelectedGuestID(null)

        setDeletingGuest(guest)
    }

    function handleDeleteGuest() {

        if (!canManageGuests || !deletingGuest) return

        const hasHistory = guestlists.some(
            entry => entry.person_id === deletingGuest.person_id
        )

        if (hasHistory) {

            alert("This guest cannot be deleted because they have registration history.")

            setDeletingGuest(null)

            return
        }

        setGuests(previous =>
            previous.filter(
                guest => guest.person_id !== deletingGuest.person_id
            )
        )

        setDeletingGuest(null)
    }

    const columns = [
        {
            key: "name",
            label: "Guest",
            render: guest => (
                <div className = "table-primary-cell">

                    <strong>{guest.fname} {guest.lname}</strong>

                    <span>Guest #{guest.person_id}</span>

                </div>
            )
        },
        {
            key: "phone",
            label: "Phone"
        },
        {
            key: "registrations",
            label: "Booked",
            render: guest =>
                getGuestStats(guest, guestlists).registrations
        },
        {
            key: "arrivals",
            label: "Arrived",
            render: guest =>
                getGuestStats(guest, guestlists).arrivals
        },
        {
            key: "conversion",
            label: "Conversion",
            render: guest =>
                `${getGuestStats(guest, guestlists).conversionRate}%`
        },
        {
            key: "category",
            label: "Category",
            render: guest =>
                getGuestCategory(
                    getGuestStats(guest, guestlists).arrivals
                )
        },
        {
            key: "actions",
            label: "Profile",
            render: guest => (
                <button
                    type = "button"
                    className = "table-action-button"
                    title = "View guest profile"
                    aria-label = {`View ${guest.fname}'s profile`}
                    onClick = {() => setSelectedGuestID(guest.person_id)}
                >
                    <ArrowUpRight size = {16} />
                </button>
            )
        }
    ]

    return (
        <div className = "management-page blackbook-page">

            <div className = "blackbook-heading">

                <span className = "blackbook-eyebrow">
                    SOCIAL HQ / GUEST INTELLIGENCE
                </span>

                <PageHeader
                    title = "BLACKBOOK"
                    description = "Every guest. Every night. Every connection."
                >

                    {canManageGuests && (
                        <ActionButton
                            icon = {Plus}
                            onClick = {() => setIsCreateOpen(true)}
                        >
                            Add Guest
                        </ActionButton>
                    )}

                </PageHeader>

                <div className = "blackbook-racing-stripes">

                    <span />
                    <span />
                    <span />

                </div>

            </div>

            <div className = "blackbook-stat-strip">

                <div className = "blackbook-stat">

                    <strong>{totalGuests}</strong>

                    <span>Total Guests</span>

                </div>

                <div className = "blackbook-stat blackbook-stat-green">

                    <strong>{attendedGuests}</strong>

                    <span>Attended Guests</span>

                </div>

                <div className = "blackbook-stat blackbook-stat-blue">

                    <strong>{returningGuests}</strong>

                    <span>Returning Guests</span>

                </div>

                <div className = "blackbook-stat blackbook-stat-yellow">

                    <strong>{upcomingBirthdays}</strong>

                    <span>Upcoming Birthdays</span>

                </div>

            </div>

            <UpcomingBirthdays
                guests = {guests}
                onSelectGuest = {guest => setSelectedGuestID(guest.person_id)}
            />

            <div className = "blackbook-directory">

                <div className = "blackbook-directory-header">

                    <div>

                        <h2>Guest Directory</h2>

                        <p>
                            {filteredGuests.length} of {totalGuests} guests
                        </p>

                    </div>

                    <div className = "blackbook-view-toggle">

                        <button
                            type = "button"
                            className = {view === "grid" ? "view-active" : ""}
                            onClick = {() => setView("grid")}
                            aria-label = "Grid view"
                            aria-pressed = {view === "grid"}
                            title = "Grid view"
                        >

                            <LayoutGrid size = {18} />

                        </button>

                        <button
                            type = "button"
                            className = {
                                view === "list" ? "view-active" : ""
                            }
                            onClick = {() => setView("list")}
                            aria-label = "List view"
                            aria-pressed = {view === "list"}
                            title = "List view"
                        >

                            <List size = {18} />

                        </button>

                    </div>

                </div>

                <SearchBar
                    value = {search}
                    onChange = {setSearch}
                    placeholder = "Search name, phone or email..."
                />

                {filteredGuests.length === 0 ? (

                    <EmptyState
                        title = "No guests found"
                        description = "Try searching for a different guest."
                    />

                ) : view === "grid" ? (

                    <div className = "blackbook-guest-grid">

                        {filteredGuests.map(guest => (

                            <GuestCard
                                key = {guest.person_id}
                                guest = {guest}
                                guestlists = {guestlists}
                                onClick = {guest => setSelectedGuestID(guest.person_id)}
                            />

                        ))}

                    </div>

                ) : (

                    <div className = "management-panel">

                        <DataTable
                            columns = {columns}
                            rows = {filteredGuests}
                            rowKey = "person_id"
                        />

                    </div>

                )}

            </div>

            {isCreateOpen && (
                <GuestFormModal
                    isOpen = {true}
                    onClose = {() => setIsCreateOpen(false)}
                    onSubmit = {handleCreateGuest}
                />
            )}

            {selectedGuest && (
                <GuestProfileModal
                    guest = {selectedGuest}
                    guestlists = {guestlists}
                    events = {events}
                    onClose = {() => setSelectedGuestID(null)}
                    onEdit = {handleEditGuest}
                    onDelete = {handleRequestDelete}
                />
            )}

            {editingGuest && (
                <GuestFormModal
                    key = {editingGuest.person_id}
                    isOpen = {true}
                    guest = {editingGuest}
                    onClose = {() => setEditingGuest(null)}
                    onSubmit = {handleUpdateGuest}
                />
            )}

            <ConfirmDialog
                isOpen = {deletingGuest !== null}
                onClose = {() => setDeletingGuest(null)}
                onConfirm = {handleDeleteGuest}
                title = "Delete Guest Profile"
                message = {`Are you sure you want to delete ${deletingGuest?.fname} ${deletingGuest?.lname}? This action cannot be undone.`}
                confirmLabel = "Delete Guest"
                variant = "danger"
            />

        </div>
    )
}

export default Guests
