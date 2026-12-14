import ConfirmDialog from '../components/ConfirmDialog';
import useDeletion from '../hooks/useDeletion';
import { deleteGuest } from '../api/deletions';
import { useEffect, useState } from "react";
import { Plus, LayoutGrid, List, ArrowUpRight } from "lucide-react";

import { useAuth } from "../context/AuthContext";
import { ROLES } from "../config/permissions";

import PageHeader from "../components/PageHeader";
import ActionButton from "../components/ActionButton";
import SearchBar from "../components/SearchBar";
import DataTable from "../components/DataTable";
import EmptyState from "../components/EmptyState";
import LoadingState from "../components/LoadingState";
import { loadBlackbookPerformance, loadGuestPerformance } from "../api/guestPerformance";
import { loadGuests, createGuest, updateGuest } from "../api/guests";

import GuestCard from "../components/GuestCard";
import GuestFormModal from "../components/GuestFormModal";
import GuestProfileModal from "../components/GuestProfileModal";
import UpcomingBirthdays from "../components/UpcomingBirthdays";

import {
    getGuestStats,
    getGuestCategory,
    getUpcomingBirthdays
} from "../utils/guestAnalytics";

function GuestsContent() {

    const { user, request } = useAuth()
    const [selectedGuestID, setSelectedGuestID] = useState(null)
    const canManageGuests = user?.roles?.includes(ROLES.MANAGER) ?? false
    // Blackbook uses server guest IDs. Do not join them to the demo guestlists.
    const [storedGuests, setGuests] = useState([])
    const deletion = useDeletion(target => deleteGuest(request, target), target => {
        setGuests(previous => previous.filter(row => row.person_id !== target.person_id));
        setSelectedGuestID(null);
        retryPerformance();
    });

    const [performance,setPerformance] = useState(null)
    const [performanceError,setPerformanceError] = useState("")
    const [metricsReload,setMetricsReload] = useState(0)
    const [detail,setDetail] = useState(null)
    const [detailReload,setDetailReload] = useState(0)
    const [detailError,setDetailError] = useState("")
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState("")
    const [reload, setReload] = useState(0)

    useEffect(() => {
        let active = true
        loadGuests(request).then(saved => {
            if (active) { setGuests(saved); setLoadError("") }
        }).catch(error => {
            if (active) { setGuests([]); setLoadError(error.message) }
        }).finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [request, reload])

    useEffect(() => {
        let active=true
        loadBlackbookPerformance(request).then(data => {
            if (active) {setPerformance(data);setPerformanceError("")}
        }).catch(error => {if(active) {setPerformance(null);setPerformanceError(error.message)}})
        return () => {active=false}
    },[request,metricsReload,reload])

    useEffect(() => {
        if (selectedGuestID === null) return
        let active=true
        loadGuestPerformance(request,selectedGuestID).then(data => {
            if (active) {setDetail(data);setDetailError("")}
        }).catch(error => {if(active) {setDetail(null);setDetailError(error.message)}})
        return () => {active=false}
    },[request,selectedGuestID,detailReload])

    function selectGuest(guest) {
        setDetail(null)
        setDetailError("")
        setSelectedGuestID(guest.person_id)
    }
    function retryPerformance() {
        setPerformance(null)
        setPerformanceError("")
        setMetricsReload(value => value+1)
    }
    const guests=storedGuests.map(guest => ({...guest,...performance?.guests.find(row => row.person_id === guest.person_id)}))

    const [search, setSearch] = useState("")

    const [view, setView] = useState("grid")

    const [isCreateOpen, setIsCreateOpen] = useState(false)


    const [editingGuest, setEditingGuest] = useState(null)


    const selectedContact = guests.find(guest => guest.person_id === selectedGuestID)
    const currentDetail = detail?.person_id === selectedGuestID ? detail : null
    const selectedGuest = selectedContact ? {...selectedContact,...currentDetail} : null
    
    const totalGuests = loading || loadError ? "—" : guests.length

    const attendedGuests = performance?.summary.attended_guests ?? "—"

    const returningGuests = performance?.summary.returning_guests ?? "—"

    const upcomingBirthdays = loading || loadError ? "—" : getUpcomingBirthdays(guests).length

    const filteredGuests = guests.filter(guest => {

        const query = search.trim().toLowerCase()

        const fullName = `${guest.fname} ${guest.lname}`.toLowerCase()

        const phone = guest.phone || ""

        const email = (guest.email || "").toLowerCase()

        const phoneQuery = query.replace(/\D/g, "")

        return fullName.includes(query) || email.includes(query) || (phoneQuery.length > 0 && phone.includes(phoneQuery))
    })

    async function handleCreateGuest(formData) {
        if (!canManageGuests) return
        const saved = await createGuest(request, formData)
        setGuests(previous => [...previous, saved])
        retryPerformance()
        setIsCreateOpen(false)
        setSearch("")
    }

    function handleEditGuest(guest) {

        if (!canManageGuests) return

        setSelectedGuestID(null)

        setEditingGuest(guest)
    }

    async function handleUpdateGuest(formData) {
        if (!canManageGuests || !editingGuest) return
        const saved = await updateGuest(request, editingGuest.person_id, formData)
        setGuests(previous => previous.map(guest => guest.person_id === saved.person_id ? saved : guest))
        setEditingGuest(null)
        selectGuest(saved)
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
                getGuestStats(guest).registrations ?? "—"
        },
        {
            key: "arrivals",
            label: "Arrived",
            render: guest =>
                getGuestStats(guest).arrivals ?? "—"
        },
        {
            key: "conversion",
            label: "Conversion",
            render: guest => { const value=getGuestStats(guest).conversionRate; return value === null ? "—" : `${value}%` }
        },
        {
            key: "category",
            label: "Category",
            render: guest =>
                getGuestCategory(
                    getGuestStats(guest).arrivals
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
                    onClick = {() => selectGuest(guest)}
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
                            disabled = {loading || Boolean(loadError)}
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

            {performanceError && <div role="alert"><p>{performanceError}</p><ActionButton onClick={retryPerformance}>Retry statistics</ActionButton></div>}

            {!loading && !loadError && <UpcomingBirthdays
                guests = {guests}
                onSelectGuest = {selectGuest}
            />}

            <div className = "blackbook-directory">

                <div className = "blackbook-directory-header">

                    <div>

                        <h2>Guest Directory</h2>

                        <p>
                            {loading || loadError ? "—" : `${filteredGuests.length} of ${guests.length} guests`}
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

                {loading ? <LoadingState title="Loading guests…" /> : loadError ? (
                    <div role="alert">
                        <p>{loadError}</p>
                        <ActionButton onClick={() => { setLoading(true); setLoadError(""); setReload(value => value + 1) }}>Retry</ActionButton>
                    </div>
                ) : filteredGuests.length === 0 ? (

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
                                onClick = {selectGuest}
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
                    history = {currentDetail?.history ?? null}
                    loading = {!currentDetail && !detailError}
                    error = {detailError}
                    onRetry = {() => {setDetail(null);setDetailError("");setDetailReload(value => value+1)}}
                    onClose = {() => setSelectedGuestID(null)}
                    onEdit = {handleEditGuest}
                    onDelete = {guest => { setSelectedGuestID(null); deletion.open(guest) }}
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



      <ConfirmDialog isOpen={deletion.target !== null} onClose={deletion.close} onConfirm={deletion.confirm}
        title="Delete Guest Profile" message={`Delete ${deletion.target?.fname || ""} ${deletion.target?.lname || ""}? Booking and attendance history will prevent deletion. Shared contact records and accounts are preserved.`} confirmLabel="Delete Guest"
        loading={deletion.pending} error={deletion.error} />
        </div>
    )
}

function Guests() {
    const {user} = useAuth()
    return <GuestsContent key={`${user?.person_id}:${user?.roles?.join(',')}`} />
}
export default Guests
