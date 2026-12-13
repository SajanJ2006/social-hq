import { useState } from "react"
import { Users, UserCheck, Clock, TrendingUp, CheckCircle } from "lucide-react"
import { useData } from "../context/DataContext"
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
    
    const { user } = useAuth()
    
    const { events, guestlists, setGuestLists, guests } = useData()
    
    const canCheckIn = user?.role === ROLES.MANAGER || user?.role === ROLES.DOOR_STAFF

    const availableEvents = events.filter(event => event.status === "active")

    const [selectedEventID, setSelectedEventID] = useState(String(availableEvents[0]?.id || ""))

    const [search, setSearch] = useState("")

    const [filters, setFilters] = useState({status: ""})

    const [selectedEntry, setSelectedEntry ] = useState(null)

    const [groupSize, setGroupSize] = useState("1")

    const selectedEvent = availableEvents.find(event => event.id === Number(selectedEventID))

    const eventGuestlists = selectedEvent ? guestlists.filter(entry => entry.event_id === selectedEvent.id) : []

    const registrations = eventGuestlists.filter(entry => entry.status !== "cancelled")

    const totalRegistrations = registrations.length

    const totalArrivals = registrations.filter(entry => entry.arrived).length

    const pendingArrivals = totalRegistrations - totalArrivals

    const conversionRate = totalRegistrations > 0 ? ((totalArrivals / totalRegistrations) * 100).toFixed(1) : "0.0"

    const totalAttendance = registrations.filter(entry => entry.arrived).reduce((total, entry) => total + (entry.group_size || 1), 0)

    function getEntryStatus(entry) {

        if (entry.status === "cancelled") return "cancelled"

        if (entry.arrived) return "arrived"

        return "registered"
    }

    function getGuest(entry) {

        return guests.find(
            guest => guest.person_id === entry.person_id
        )
    }

    const checkInFilters = [
        {
            key: "status",
            label: "Status",
            placeholder: "All statuses",
            options: [
                { value: "registered", label: "Pending" },
                { value: "arrived", label: "Arrived" },
                { value: "cancelled", label: "Cancelled" }
            ]
        }
    ]

    const filteredGuestlists = eventGuestlists.filter(entry => {

        const guest = getGuest(entry)

        const query = search.trim().toLowerCase()

        const phoneQuery = query.replace(/\D/g, "")

        const matchesSearch = entry.guest_name.toLowerCase().includes(query) || entry.promoter_name.toLowerCase().includes(query) || (phoneQuery.length > 0 && (guest?.phone || "").replace(/\D/g, "").includes(phoneQuery))

        const matchesStatus = !filters.status || getEntryStatus(entry) === filters.status

        return matchesSearch && matchesStatus
    })

    function handleSelectEvent(event) {

        setSelectedEventID(event.target.value)

        setSearch("")

        setFilters({ status: "" })

        setSelectedEntry(null)
    }

    function handleFilterChange(key, value) {

        setFilters(previous => ({
            ...previous,
            [key]: value
        }))
    }

    function handleOpenCheckIn(entry) {

        if (!canCheckIn || !selectedEvent) return

        if (entry.event_id !== selectedEvent.id) return

        if (entry.arrived || entry.status === "cancelled") return

        setSelectedEntry(entry)

        setGroupSize("1")
    }

    function handleCloseCheckIn() {

        setSelectedEntry(null)

        setGroupSize("1")
    }

    function handleConfirmCheckIn(event) {

        event.preventDefault()

        if (!canCheckIn || !selectedEntry || !selectedEvent) return

        const size = Number(groupSize)

        if (!Number.isInteger(size) || size < 1) {

            alert("Please enter a valid group size.")

            return
        }

        const checkInTime = new Date().toISOString()

        setGuestLists(previous => previous.map(entry => {

            if (
                entry.entry_id !== selectedEntry.entry_id ||
                entry.event_id !== selectedEvent.id ||
                entry.arrived ||
                entry.status === "cancelled"
            ) return entry

            return {
                ...entry,
                arrived: true,
                group_size: size,
                check_in_time: checkInTime
            }
        }))

        handleCloseCheckIn()
    }

    const columns = [
        {
            key: "guest_name",
            label: "Guest",
            render: entry => (
                <div className = "table-primary-cell">
                    <strong>{entry.guest_name}</strong>
                    <span>{getGuest(entry)?.phone || "No phone number"}</span>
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
                <StatusBadge status = {getEntryStatus(entry)} />
            )
        },
        {
            key: "group_size",
            label: "Group Size",
            render: entry => entry.arrived ? entry.group_size || 1: "—"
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
                    disabled = {!canCheckIn || entry.arrived || entry.status === "cancelled"}
                    onClick = {() => handleOpenCheckIn(entry)}
                >
                    {entry.arrived ? "Checked In" : entry.status === "cancelled" ? "Cancelled" : "Check In"}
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
                    placeholder = "Select an active event"
                    options = {availableEvents.map(event => ({
                        value: event.id,
                        label: `${event.name} — ${event.venue}`
                    }))}
                />

                {selectedEvent && (
                    <div className = "check-in-event-details">

                        <StatusBadge status = "active" />

                        <span>{selectedEvent.venue}</span>

                        <span>•</span>

                        <span>
                            {new Date(`${selectedEvent.date}T00:00:00`).toLocaleDateString("en-US", {month: "long", day: "numeric", year: "numeric"})}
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
                    description = {`${totalAttendance} ${totalAttendance === 1 ? "person" : "people"} admitted`}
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

                        <h2>Event Guestlist</h2>

                        <p>Search and verify guests at the door.</p>

                    </div>

                    <span className = "management-record-count">
                        {filteredGuestlists.length} of {eventGuestlists.length} entries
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

                <DataTable
                    columns = {columns}
                    rows = {filteredGuestlists}
                    rowKey = "entry_id"
                    emptyMessage = "No guests found"
                    emptyDescription = "Select an active event or adjust your search."
                />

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
                            onChange = {event => setGroupSize(event.target.value)}
                            min = {1}
                            step = {1}
                            hint = "Total people entering, including the registered guest."
                            required
                        />

                        <div className = "form-actions">

                            <ActionButton
                                variant = "secondary"
                                onClick = {handleCloseCheckIn}
                            >
                                Cancel
                            </ActionButton>

                            <ActionButton
                                type = "submit"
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