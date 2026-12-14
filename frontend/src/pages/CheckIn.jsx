import { useEffect, useRef, useState } from "react"
import { Users, UserCheck, Clock, TrendingUp, CheckCircle } from "lucide-react"
import { loadCheckIn, confirmArrival, MAX_GROUP_SIZE } from "../api/checkin"
import { guestlistTotals } from "../config/guestlists"
import LoadingState from "../components/LoadingState"
import { useAuth } from "../context/AuthContext"
import { ROLES } from "../config/permissions"

import PageHeader from "../components/PageHeader"
import StatCard from "../components/StatCard"
import SearchBar from "../components/SearchBar"
import FilterBar from "../components/FilterBar"
import DataTable from "../components/DataTable"
import StatusBadge from "../components/StatusBadge"
import ActionButton from "../components/ActionButton"
import FormField from "../components/FormField"
import Modal from "../components/Modal"

function CheckIn() {
    
    const { user, request } = useAuth()
    const canCheckIn = user?.roles?.some(role => [ROLES.MANAGER, ROLES.DOOR_STAFF].includes(role)) ?? false
    const [events, setEvents] = useState([])
    const [guestlists, setGuestLists] = useState([])
    const [selectedEventID, setSelectedEventID] = useState("")
    const selection = useRef("")
    const loadAttempt = useRef(0)
    const savedBeforeRefresh = useRef(false)
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState("")
    const [reload, setReload] = useState(0)
    const [search, setSearch] = useState("")
    const [filters, setFilters] = useState({ status: "" })
    const [selectedEntry, setSelectedEntry] = useState(null)
    const [groupSize, setGroupSize] = useState("1")
    const [saving, setSaving] = useState(false)
    const [confirmError, setConfirmError] = useState("")
    const [blocked, setBlocked] = useState(false)
    const inFlight = useRef(false)

    useEffect(() => {
        let active = true
        const attempt = ++loadAttempt.current
        loadCheckIn(request, selection.current).then(data => {
            if (active && attempt === loadAttempt.current) {
                setEvents(data.events)
                setGuestLists(data.guestlists)
                selection.current = data.selectedEventID
                setSelectedEventID(data.selectedEventID)
                setLoadError("")
                savedBeforeRefresh.current = false
            }
        }).catch(error => {
            if (active && attempt === loadAttempt.current) {
                setLoadError((savedBeforeRefresh.current ? "Arrival saved, but refreshing the guestlist failed. " : "") + error.message)
            }
        }).finally(() => {
            if (active && attempt === loadAttempt.current) setLoading(false)
        })
        return () => { active = false }
    }, [request, reload])

    const availableEvents = events.filter(event => event.status === 2)
    const selectedEvent = availableEvents.find(event => event.Event_id === Number(selectedEventID))
    const eventGuestlists = selectedEvent ? guestlists.filter(entry => entry.event_id === selectedEvent.Event_id) : []
    const totals = guestlistTotals(eventGuestlists)
    const unavailable = loading || Boolean(loadError) || !selectedEvent
    const totalRegistrations = unavailable ? "—" : totals.registrations
    const totalArrivals = unavailable ? "—" : totals.arrivals
    const pendingArrivals = unavailable ? "—" : totals.pending
    const conversionRate = unavailable ? "—" : `${totals.conversion}%`
    const arrivedEntries = eventGuestlists.filter(entry => entry.arrived)
    const totalAttendance = arrivedEntries.some(entry => !Number.isInteger(entry.group_size) || entry.group_size < 1)
        ? null : arrivedEntries.reduce((total, entry) => total + entry.group_size, 0)
    const venueLabel = event => event.Venue_name || (event.Venue_id == null ? "Venue not set" : `Venue #${event.Venue_id}`)

    function getEntryStatus(entry) {
        if (entry.status === "cancelled") return "cancelled"
        if (entry.arrived) return "arrived"
        return entry.status === "registered" ? "registered" : "unknown"
    }

    const checkInFilters = [{
        key: "status", label: "Status", placeholder: "All statuses",
        options: [
            { value: "registered", label: "Pending" },
            { value: "arrived", label: "Arrived" },
            { value: "cancelled", label: "Cancelled" }
        ]
    }]

    const filteredGuestlists = eventGuestlists.filter(entry => {
        const query = search.trim().toLowerCase()
        const phoneQuery = query.replace(/\D/g, "")
        const matchesSearch = entry.guest_name.toLowerCase().includes(query) ||
            entry.promoter_name.toLowerCase().includes(query) ||
            (phoneQuery.length > 0 && (entry.phone || "").replace(/\D/g, "").includes(phoneQuery))
        const matchesStatus = !filters.status || (filters.status === "arrived" ? entry.arrived : getEntryStatus(entry) === filters.status)
        return matchesSearch && matchesStatus
    })

    function handleSelectEvent(event) {
        if (inFlight.current) return
        ++loadAttempt.current
        selection.current = event.target.value
        setSelectedEventID(event.target.value)
        setSearch("")
        setFilters({ status: "" })
        setSelectedEntry(null)
        setLoading(true)
        setLoadError("")
        setReload(value => value + 1)
    }

    function handleFilterChange(key, value) {
        setFilters(previous => ({ ...previous, [key]: value }))
    }

    function handleOpenCheckIn(entry) {
        if (!canCheckIn || unavailable || !selectedEvent || entry.event_id !== selectedEvent.Event_id ||
            entry.arrived || entry.status !== "registered") return
        setSelectedEntry(entry)
        setGroupSize("1")
        setConfirmError("")
        setBlocked(false)
    }

    function handleCloseCheckIn() {
        if (inFlight.current) return
        setSelectedEntry(null)
        setGroupSize("1")
        setConfirmError("")
        setBlocked(false)
    }

    async function handleConfirmCheckIn(event) {
        event.preventDefault()
        if (inFlight.current || blocked || !canCheckIn || !selectedEntry || !selectedEvent) return
        const size = Number(groupSize)
        if (!Number.isSafeInteger(size) || size < 1 || size > MAX_GROUP_SIZE) {
            setConfirmError("Please enter a valid whole-number group size.")
            return
        }
        inFlight.current = true
        setSaving(true)
        setConfirmError("")
        try {
            const attendance = await confirmArrival(request, selectedEntry, size)
            // Use saved server values, including the server-assigned arrival time.
            setGuestLists(previous => previous.map(entry => entry.entry_id === selectedEntry.entry_id
                ? { ...entry, arrived: true, attendance_id: attendance.attendance_id,
                    group_size: attendance.group_size, check_in_time: attendance.check_in_time }
                : entry))
            setSelectedEntry(null)
            setGroupSize("1")
            savedBeforeRefresh.current = true
            setReload(value => value + 1)
        } catch (error) {
            const uncertain = !error.status || error.status >= 500
            setConfirmError(error.message + (uncertain
                ? " Reload the guestlist before retrying because the arrival may already have been saved." : ""))
            if (error.status !== 422) {
                setBlocked(true)
                setReload(value => value + 1)
            }
        } finally {
            inFlight.current = false
            setSaving(false)
        }
    }

    const columns = [
        {
            key: "guest_name",
            label: "Guest",
            render: entry => (
                <div className = "table-primary-cell">
                    <strong>{entry.guest_name}</strong>
                    <span>{entry.phone || "No phone number"}</span>
                </div>
            )
        },
        {
            key: "promoter_name",
            label: "Promoter"
        },
        {
            key: "status",
            label: "Status",
            render: entry => (
                <StatusBadge status = {getEntryStatus(entry)} label = {{ registered: "Pending", arrived: "Arrived", cancelled: "Cancelled", unknown: "Unknown" }[getEntryStatus(entry)]} />
            )
        },
        {
            key: "group_size",
            label: "Group Size",
            render: entry => entry.arrived ? entry.group_size ?? "—" : "—"
        },
        {
            key: "check_in_time",
            label: "Arrival Time",
            render: entry => entry.check_in_time ? new Date(entry.check_in_time).toLocaleTimeString("en-US", {hour: "numeric", minute: "2-digit"}): "—"
        },
        {
            key: "actions",
            label: "Actions",
            render: entry => (
                <ActionButton
                    icon = {CheckCircle}
                    variant = {entry.arrived ? "secondary" : "primary"}
                    disabled = {!canCheckIn || unavailable || saving || entry.arrived || entry.status !== "registered"}
                    onClick = {() => handleOpenCheckIn(entry)}
                >
                    {entry.arrived ? "Checked In" : entry.status === "cancelled" ? "Cancelled" : entry.status === "registered" ? "Check In" : "Unavailable"}
                </ActionButton>
            )
        }
    ]

    return (
        <div className = "management-page">

            <PageHeader
                title = "Guest Check-in"
                description = "Verify registrations and manage live event arrivals."
            />

            <div className = "management-panel check-in-event-panel">

                <FormField
                    label = "Active Event"
                    name = "event_id"
                    type = "select"
                    value = {selectedEventID}
                    onChange = {handleSelectEvent}
                    disabled = {loading || saving || availableEvents.length === 0 || Boolean(loadError)}
                    placeholder = "Select an active event"
                    options = {availableEvents.map(event => ({
                        value: event.Event_id,
                        label: `${event.Event_name || `Event #${event.Event_id}`} — ${venueLabel(event)}`
                    }))}
                />

                {selectedEvent && (
                    <div className = "check-in-event-details">

                        <StatusBadge status = "active" />

                        <span>{venueLabel(selectedEvent)}</span>

                        <span>•</span>

                        <span>
                            {selectedEvent.Event_date ? new Date(`${selectedEvent.Event_date}T00:00:00`).toLocaleDateString("en-US", {month: "long", day: "numeric", year: "numeric"}) : "Date not set"}
                        </span>


                    </div>
                )}

            </div>

            <div className = "dashboard-stats">

                <StatCard
                    title = "Registrations"
                    value = {totalRegistrations}
                    description = "Registered guests"
                    icon = {Users}
                    color = "blue"
                />

                <StatCard
                    title = "Arrivals"
                    value = {totalArrivals}
                    description = {unavailable ? "Attendance unavailable" : totalAttendance === null ? "Admitted total unavailable" : `${totalAttendance} ${totalAttendance === 1 ? "person" : "people"} admitted`}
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

                        <h2>Event Guestlist</h2>

                        <p>Search and verify guests at the door.</p>

                    </div>

                    <span className = "management-record-count">
                        {unavailable ? "—" : `${filteredGuestlists.length} of ${eventGuestlists.length} entries`}
                    </span>

                </div>

                <div className = "management-toolbar">

                    <SearchBar
                        value = {search}
                        onChange = {setSearch}
                        placeholder = "Search name or phone number..."
                    />

                    <FilterBar
                        filters = {checkInFilters}
                        values = {filters}
                        onChange = {handleFilterChange}
                        onReset = {() => setFilters({ status: "" })}
                    />

                </div>

                {loading ? <LoadingState title="Loading check-in…" /> : loadError ? (
                    <div role="alert">
                        <p>{loadError}</p>
                        <ActionButton onClick={() => { ++loadAttempt.current; setLoading(true); setReload(value => value + 1) }}>Retry</ActionButton>
                    </div>
                ) : <DataTable
                    columns = {columns}
                    rows = {filteredGuestlists}
                    rowKey = "entry_id"
                    emptyMessage = {availableEvents.length === 0 ? "No active events" : "No guests found"}
                    emptyDescription = {availableEvents.length === 0 ? "An event must be Active before guests can check in." : "Select an active event or adjust your search."}
                />}

            </div>

            <Modal
                isOpen = {selectedEntry !== null}
                onClose = {handleCloseCheckIn}
                title = "Confirm Guest Check-in"
                description = "Verify the guest and enter their total group size."
                size = "small"
            >

                {selectedEntry && (

                    <form
                        className = "form-layout"
                        onSubmit = {handleConfirmCheckIn}
                        aria-busy = {saving}
                    >

                        <div className = "check-in-guest-summary">

                            <h3>{selectedEntry.guest_name}</h3>

                            <p>{selectedEntry.event_name}</p>

                            <p>Promoter: {selectedEntry.promoter_name}</p>

                        </div>

                        <FormField
                            label = "Group Size"
                            name = "group_size"
                            type = "number"
                            value = {groupSize}
                            onChange = {event => { setGroupSize(event.target.value); setConfirmError("") }}
                            disabled = {saving || blocked}
                            min = {1}
                            max = {MAX_GROUP_SIZE}
                            step = {1}
                            hint = "Total people entering, including the registered guest."
                            required
                        />

                        {confirmError && <p className="form-error" role="alert">{confirmError}</p>}

                        <div className = "form-actions">

                            <ActionButton
                                variant = "secondary"
                                onClick = {handleCloseCheckIn}
                                disabled = {saving}
                            >
                                Cancel
                            </ActionButton>

                            <ActionButton
                                type = "submit"
                                loading = {saving}
                                disabled = {blocked}
                                icon = {CheckCircle}
                            >
                                Confirm Arrival
                            </ActionButton>

                        </div>

                    </form>

                )}

            </Modal>

        </div>
    )
}

export default CheckIn