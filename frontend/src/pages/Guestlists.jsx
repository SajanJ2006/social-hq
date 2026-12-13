import { useEffect, useRef, useState } from "react";
import { Users, UserCheck, Clock, TrendingUp, Plus, Pencil, Trash2 } from 'lucide-react'
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import ActionButton from "../components/ActionButton";
import LoadingState from "../components/LoadingState";
import { loadGuestlists, lookupRegistrationGuest, createRegistration, updateRegistration, deleteRegistration } from "../api/guestlists";
import { guestlistTotals } from "../config/guestlists";
import GuestlistFormModal from "../components/GuestlistFormModal";
import SearchBar from "../components/SearchBar";
import FilterBar from "../components/FilterBar";
import DataTable from "../components/DataTable";
import StatusBadge from "../components/StatusBadge";
import ConfirmDialog from "../components/ConfirmDialog";
import { useAuth } from "../context/AuthContext";
import { ROLES } from "../config/permissions";

function Guestlists() {

    const { user, request } = useAuth()

    const isManager = user?.roles?.includes(ROLES.MANAGER)

    const isPromoter = !isManager && user?.roles?.includes(ROLES.PROMOTER)

    const [guestlists, setGuestLists] = useState([])
    const [events, setEvents] = useState([])
    const [promoters, setPromoters] = useState([])
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState("")
    const [reload, setReload] = useState(0)
    const [deleting, setDeleting] = useState(false)
    const [deleteError, setDeleteError] = useState("")
    const deleteInFlight = useRef(false)

    useEffect(() => {
        let active = true
        loadGuestlists(request).then(data => {
            if (active) {
                setGuestLists(data.guestlists); setEvents(data.events); setPromoters(data.promoters); setLoadError("")
            }
        }).catch(error => {
            if (active) { setGuestLists([]); setLoadError(error.message) }
        }).finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [request, reload])

    const [search, setSearch] = useState("")

    const[filters, setFilters] = useState({event: "", promoter: "", status: ""})

    const [isCreateOpen, setIsCreateOpen] = useState(false)

    const [editingEntry, setEditingEntry] = useState(null)

    const [deletingEntry, setDeletingEntry] = useState(null)

    const scopedGuestlists = guestlists.filter(entry => isManager || (isPromoter && user?.promoterID != null && Number(entry.promoter_id) === Number(user.promoterID)))

    const totals = guestlistTotals(scopedGuestlists)
    const unavailable = loading || Boolean(loadError)
    const totalRegistrations = unavailable ? "—" : totals.registrations
    const totalArrivals = unavailable ? "—" : totals.arrivals
    const pendingArrivals = unavailable ? "—" : totals.pending
    const conversionRate = unavailable ? "—" : `${totals.conversion}%`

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
        return entry.status === "registered" ? "registered" : "unknown"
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
            !filters.status || (filters.status === "arrived" ? entry.arrived : getEntryStatus(entry) === filters.status)
    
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

    async function handleCreateGuestlist(formData) {
        if (!canManageEntry(formData)) return
        const existing = await lookupRegistrationGuest(request, formData.phone)
        let reuseExisting = false
        if (existing) {
            const name = `${existing.fname || ""} ${existing.lname || ""}`.trim()
            if (name.toLowerCase() !== formData.guest_name.toLowerCase()) {
                reuseExisting = window.confirm(`This phone number belongs to ${name || "an existing guest"}. Use their existing guest profile without editing it?`)
                if (!reuseExisting) return
            }
        }
        const saved = await createRegistration(request, formData, reuseExisting)
        setGuestLists(previous => [...previous, saved])
        setIsCreateOpen(false)
        setSearch("")
        handleResetFilters()
    }

    function handleEditGuestlist(entry) {
        if (canManageEntry(entry)) setEditingEntry(entry)
    }

    async function handleUpdateGuestlist(formData) {
        if (!editingEntry || !canManageEntry(editingEntry) || !canManageEntry(formData)) return
        const saved = await updateRegistration(request, editingEntry.entry_id, formData)
        setGuestLists(previous => previous.map(entry => entry.entry_id === saved.entry_id ? saved : entry))
        setEditingEntry(null)
    }

    async function handleDeleteGuestlist() {
        if (!deletingEntry || deletingEntry.arrived || !canManageEntry(deletingEntry) || deleteInFlight.current) return
        deleteInFlight.current = true
        setDeleting(true)
        setDeleteError("")
        try {
            await deleteRegistration(request, deletingEntry.entry_id)
            setGuestLists(previous => previous.filter(entry => entry.entry_id !== deletingEntry.entry_id))
            setDeletingEntry(null)
        } catch (error) {
            setDeleteError(error.message)
            if (error.status === 409) setReload(value => value + 1)
        } finally {
            deleteInFlight.current = false
            setDeleting(false)
        }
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
        render: entry => entry.date_added ? new Date(
            `${entry.date_added}T00:00:00`
        ).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric"
        }) : "Not set"
    },
    {
        key: "status",
        label: "Status",
        render: entry => (
            <StatusBadge status={getEntryStatus(entry)} label={{ registered: "Registered", cancelled: "Cancelled", arrived: "Arrived", unknown: "Unknown" }[getEntryStatus(entry)]} />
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
                    onClick = {() => { setDeleteError(""); setDeletingEntry(entry) }}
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
                    disabled = {unavailable || events.length === 0 || promoters.length === 0}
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
                    value = {conversionRate}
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
                        {unavailable ? "—" : `${filteredGuestlists.length} of ${scopedGuestlists.length} entries`}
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

                {loading ? <LoadingState title="Loading guestlists…" /> : loadError ? (
                    <div role="alert">
                        <p>{loadError}</p>
                        <ActionButton onClick={() => { setLoading(true); setReload(value => value + 1) }}>Retry</ActionButton>
                    </div>
                ) : <DataTable
                    columns = {columns}
                    rows = {filteredGuestlists}
                    rowKey = "entry_id"
                    emptyMessage = "No guestlist entry found."
                    emptyDescription = "Try adjusting your search or filters."
                />}

            </div>

            {isCreateOpen && (
                <GuestlistFormModal
                    isOpen = {isCreateOpen}
                    onClose = {() => setIsCreateOpen(false)}
                    onSubmit = {handleCreateGuestlist}
                    assignedPromoterID = {isPromoter ? user.promoterID : null}
                    events = {events}
                    promoters = {promoters}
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
                    events = {events}
                    promoters = {promoters}
                />
            )}
            <ConfirmDialog
                isOpen = {deletingEntry !== null}
                onClose = {() => { if (!deleteInFlight.current) setDeletingEntry(null) }}
                onConfirm = {handleDeleteGuestlist}
                loading = {deleting}
                error = {deleteError}
                title = "Delete Guestlist Entry"
                message = {`Are you sure you want to remove ${deletingEntry?.guest_name} from this guestlist? This action cannot be undone.`}
                confirmLabel = "Delete Entry"
                variant = "danger"
            />


        </div>
    )
}



export default Guestlists