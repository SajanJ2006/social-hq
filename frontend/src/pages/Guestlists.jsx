import { useState } from "react";
import { Users, UserCheck, Clock, TrendingUp, Plus, Pencil, Trash2 } from 'lucide-react'
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import ActionButton from "../components/ActionButton";
import { mockGuestlists, mockGuestOptions } from "../data/mockGuestlists";
import GuestlistFormModal from "../components/GuestlistFormModal";
import SearchBar from "../components/SearchBar";
import FilterBar from "../components/FilterBar";
import DataTable from "../components/DataTable";
import StatusBadge from "../components/StatusBadge";
import ConfirmDialog from "../components/ConfirmDialog";
import { useAuth } from "../context/AuthContext";
import { ROLES } from "../config/permissions";

function Guestlists() {

    const { user } = useAuth()

    const isManager = user?.role === ROLES.MANAGER

    const isPromoter = user?.role === ROLES.PROMOTER

    const [guestlists, setGuestLists] = useState(mockGuestlists)

    const [guests, setGuests] = useState(mockGuestOptions)

    const [search, setSearch] = useState("")

    const[filters, setFilters] = useState({event: "", promoter: "", status: ""})

    const [isCreateOpen, setIsCreateOpen] = useState(false)

    const [editingEntry, setEditingEntry] = useState(null)

    const [deletingEntry, setDeletingEntry] = useState(null)

    const scopedGuestlists = guestlists.filter(entry => isManager || (isPromoter && user?.promoterID != null && Number(entry.promoter_id) === Number(user.promoterID)))

    const registrations = scopedGuestlists.filter(entry => entry.status !== "cancelled")

    const totalRegistrations = registrations.length

    const totalArrivals = registrations.filter(entry => entry.arrived).length

    const pendingArrivals = totalRegistrations - totalArrivals

    const conversionRate = totalRegistrations > 0 ? ((totalArrivals / totalRegistrations) * 100).toFixed(1) : "0.0"

    const guestlistFilters = [
        {
            key: "event",
            label: "Event",
            placeholder: "All events",
            options: [...new Set(
                scopedGuestlists.map(entry => entry.event_name)
            )].map(name => ({
                value: name,
                label: name
            }))
        },
        {
            key: "promoter",
            label: "Promoter",
            placeholder: "All promoters",
            options: [...new Set(
                scopedGuestlists.map(entry => entry.promoter_name)
            )].map(name => ({
                value: name,
                label: name
            }))
        },
        {
            key: "status",
            label: "Status",
            placeholder: "All statuses",
            options: [
                { value: "registered", label: "Registered" },
                { value: "arrived", label: "Arrived" },
                { value: "cancelled", label: "Cancelled" }
            ]
        }
    ]


    function getEntryStatus(entry) {
        if (entry.status === "cancelled") return "cancelled"
        if (entry.arrived) return "arrived"
        return "registered"
    }

    const filteredGuestlists = scopedGuestlists.filter(entry => {
        
        const query = search.trim().toLowerCase()

        const matchesSearch = 
            entry.guest_name.toLowerCase().includes(query) || entry.promoter_name.toLowerCase().includes(query) || entry.event_name.toLowerCase().includes(query)
    
        const matchesEvent =
            !filters.event || entry.event_name === filters.event
    
        const matchesPromoter =
            !filters.promoter || entry.promoter_name === filters.promoter
    
        const matchesStatus =
            !filters.status || getEntryStatus(entry) === filters.status
    
        return matchesSearch && matchesEvent && matchesPromoter && matchesStatus
    })
    
    function handleFilterChange(key, value) {
        setFilters(previous => ({
            ...previous,
            [key]: value
        }))
    }
    
    function handleResetFilters() {
        setFilters({
            event: "",
            promoter: "",
            status: ""
        })
    }

    function canManageEntry(entry) {
        return isManager || (isPromoter && user?.promoterID != null && Number(entry.promoter_id) === Number(user.promoterID))
    }

    function handleCreateGuestlist(formData) {
        if (!canManageEntry(formData)) return

        const existingGuest = guests.find(
            guest => guest.phone === formData.phone
        )

        if (existingGuest) {

            const existingName = `${existingGuest.fname} ${existingGuest.lname}`

            if (existingName.toLowerCase() !== formData.guest_name.toLowerCase()) {

                const confirmed = window.confirm(
                    `This phone number belongs to ${existingName}. Use their existing guest profile?`
                )

                if (!confirmed) return
            }
        }

        const personID = existingGuest ? existingGuest.person_id : Math.max(0, ...guests.map(guest => guest.person_id)) + 1

        const duplicate = guestlists.some(entry => entry.person_id === personID && entry.event_id === formData.event_id)

        if (duplicate) {
            alert("This guest is already registered for this event.")
            return
        }

        const guest = existingGuest || {
            person_id: personID,
            fname: formData.fname,
            lname: formData.lname,
            phone: formData.phone
        }

        if (!existingGuest) {
            setGuests(previous => [...previous, guest])
        }

        const newID = Math.max(0, ...guestlists.map(entry => entry.entry_id)) + 1

        const newEntry = {
            ...formData,
            ...guest,
            guest_name: `${guest.fname} ${guest.lname}`,
            entry_id: newID,
            date_added: new Date().toLocaleDateString("en-CA"),
            arrived: false
        }

        setGuestLists(previous => [
            ...previous,
            newEntry
        ])

        setIsCreateOpen(false)
        setSearch("")
        handleResetFilters()
    }

    function handleEditGuestlist(entry) {
        if (!canManageEntry(entry)) return
        const guest = guests.find(
            guest => guest.person_id === entry.person_id
        )

        setEditingEntry({
            ...entry,
            fname: guest?.fname || "",
            lname: guest?.lname || "",
            phone: guest?.phone || ""
        })
    }

    function handleUpdateGuestlist(formData) {
        if (!editingEntry) return
        
        if (!canManageEntry(editingEntry)) return

        if (!canManageEntry(formData)) return



        const duplicate = guestlists.some(entry => entry.entry_id !== editingEntry.entry_id && entry.person_id === editingEntry.person_id && entry.event_id === formData.event_id)

        if (duplicate) {
            alert("This guest is already registered for this event.")
            return
        }

        setGuestLists(previous => previous.map(entry => entry.entry_id === editingEntry.entry_id? {...entry, event_id: formData.event_id, event_name: formData.event_name, promoter_id: formData.promoter_id, promoter_name: formData.promoter_name, status: formData.status}: entry))

        setEditingEntry(null)
    }

    function handleDeleteGuestlist() {
        
        if (!deletingEntry || deletingEntry.arrived) return
        if (!canManageEntry(deletingEntry)) return

        setGuestLists(previous => previous.filter(entry => entry.entry_id !== deletingEntry.entry_id))

        setDeletingEntry(null)

    }

    const columns = [
        {
            key: "guest_name",
        label: "Guest",
        render: entry => (
            <div className="table-primary-cell">
                <strong>{entry.guest_name}</strong>
                <span>Guest #{entry.person_id}</span>
            </div>
        )
    },
    {
        key: "event_name",
        label: "Event"
    },
    {
        key: "promoter_name",
        label: "Promoter"
    },
    {
        key: "date_added",
        label: "Date Added",
        render: entry => new Date(
            `${entry.date_added}T00:00:00`
        ).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric"
        })
    },
    {
        key: "status",
        label: "Status",
        render: entry => (
            <StatusBadge status={getEntryStatus(entry)} />
        )
    },
    {
        key: "actions",
        label: "Actions",
        render: entry => (
            <div className = "table-row-actions">

                <button
                    type = "button"
                    className = "table-action-button"
                    title = "Edit guestlist entry"
                    aria-label = "Edit guestlist entry"
                    onClick = {() => handleEditGuestlist(entry)}
                >
                    <Pencil size = {16} />
                </button>

                <button
                    type = "button"
                    className = "table-action-button table-action-danger"
                    title = "Delete guestlist entry"
                    aria-label = "Delete guestlist entry"
                    onClick = {() => setDeletingEntry(entry)}
                    disabled = {entry.arrived}
                >
                    <Trash2 size = {16} />
                </button>

            </div>
        )
    }

    ]


    return (
        <div className = "management-page">

            <PageHeader
                title = "Guestlists"
                description = {"Manage guest registrations and track promoter conversions"}
            >
                <ActionButton 
                    icon = {Plus}
                    onClick = {() => setIsCreateOpen(true)}
                >
                    Add Guest
                </ActionButton>
            </PageHeader>

            <div className = "dashboard-stats">
                
                <StatCard
                    title = "Total Registrations"
                    value = {totalRegistrations}
                    description = "Registered guests"
                    icon = {Users}
                    color = "blue"
                />

                <StatCard
                    title = "Total Arrivals"
                    value = {totalArrivals}
                    description = "Checked-in registrations"
                    icon = {UserCheck}
                    color = "green"
                />

                <StatCard
                    title = "Pending Arrivals"
                    value = {pendingArrivals}
                    description = "Awaiting check-in"
                    icon = {Clock}
                    color = "yellow"
                />

                <StatCard
                    title = "Conversion Rate"
                    value = {`${conversionRate}%`}
                    description = "Registrations to arrivals"
                    icon = {TrendingUp}
                    color = "red"
                />

            </div>

            <div className = "management-panel">

                <div className = "management-panel-header">
                    
                    <div className = "analytics-heading">
                        <h2>Guestlist Entries</h2>
                        <p>Monitor and manage event registrations.</p>
                    </div>

                    <span className = "management-record-count">
                        {filteredGuestlists.length} of {scopedGuestlists.length} entries
                    </span>
                </div>

                <div className = "management-toolbar">

                    <SearchBar
                        value = {search}
                        onChange = {setSearch}
                        placeholder = "Search guests..."
                    />

                    <FilterBar
                        filters = {guestlistFilters}
                        values = {filters}
                        onChange = {handleFilterChange}
                        onReset = {handleResetFilters}
                    />
                </div>

                <DataTable
                    columns = {columns}
                    rows = {filteredGuestlists}
                    rowKey = "entry_id"
                    emptyMessage = "No guestlist entry found."
                    emptyDescription = "Try adjusting your search or filters."
                />

            </div>

            {isCreateOpen && (
                <GuestlistFormModal
                    isOpen = {isCreateOpen}
                    onClose = {() => setIsCreateOpen(false)}
                    onSubmit = {handleCreateGuestlist}
                    assignedPromoterID = {isPromoter ? user.promoterID : null}
                />
            )}

            {editingEntry && (
                <GuestlistFormModal
                    key = {editingEntry.entry_id}
                    isOpen = {true}
                    entry = {editingEntry}
                    onClose = {() => setEditingEntry(null)}
                    onSubmit = {handleUpdateGuestlist}
                    assignedPromoterID = {isPromoter ? user.promoterID : null}
                />
            )}
            <ConfirmDialog
                isOpen = {deletingEntry !== null}
                onClose = {() => setDeletingEntry(null)}
                onConfirm = {handleDeleteGuestlist}
                title = "Delete Guestlist Entry"
                message = {`Are you sure you want to remove ${deletingEntry?.guest_name} from this guestlist? This action cannot be undone.`}
                confirmLabel = "Delete Entry"
                variant = "danger"
            />


        </div>
    )
}



export default Guestlists