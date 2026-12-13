import { useState } from "react";

import { Plus, Users, ClipboardList, UserCheck, TrendingUp, ArrowUpRight } from "lucide-react";

import { useData } from "../context/DataContext";
import { useAuth } from "../context/AuthContext";
import { ROLES } from "../config/permissions";

import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import ActionButton from "../components/ActionButton";
import SearchBar from "../components/SearchBar";
import FilterBar from "../components/FilterBar";
import DataTable from "../components/DataTable";
import ConfirmDialog from "../components/ConfirmDialog";

import PromoterLeaderboard from "../components/PromoterLeaderboard";
import PromoterFormModal from "../components/PromoterFormModal";
import PromoterProfileModal from "../components/PromoterProfileModal";

import { getPromoterStats, getPromoterRankings } from "../utils/promoterAnalytics";

function Promoters() {

    const { user } = useAuth()

    const {promoters, setPromoters, guestlists, setGuestLists, events} = useData()

    const canManagePromoters = user?.role === ROLES.MANAGER

    const [search, setSearch] = useState("")

    const [filters, setFilters] = useState({sort: ""})

    const [isCreateOpen, setIsCreateOpen] = useState(false)

    const [selectedPromoterID, setSelectedPromoterID] = useState(null)

    const [editingPromoter, setEditingPromoter] = useState(null)

    const [deletingPromoter, setDeletingPromoter] = useState(null)

    const selectedPromoter = promoters.find(promoter => promoter.promoter_id === selectedPromoterID)

    const promoterStats = promoters.map(promoter => ({...promoter, stats: getPromoterStats(promoter, guestlists)}))

    const totalPromoters = promoters.length

    const totalRegistrations = promoterStats.reduce((total, promoter) => total + promoter.stats.registrations, 0)

    const totalArrivals = promoterStats.reduce((total, promoter) => total + promoter.stats.arrivals,0)

    const totalAttendance = promoterStats.reduce((total, promoter) => total + promoter.stats.attendance,0)

    const conversionRate = totalRegistrations > 0 ? ((totalArrivals / totalRegistrations) * 100).toFixed(1) : "0.0"

    const promoterFilters = [
        {
            key: "sort",
            label: "Sort By",
            placeholder: "Default Ranking",
            options: [
                { value: "arrivals", label: "Most Arrivals" },
                { value: "registrations", label: "Most Registrations" },
                { value: "conversion", label: "Highest Conversion" },
                { value: "attendance", label: "Highest Attendance" },
                { value: "name", label: "Name A-Z" }
            ]
        }
    ]

    const filteredPromoters = getPromoterRankings(
        promoters,
        guestlists
    ).filter(promoter => {

        const query = search.trim().toLowerCase()

        return promoter.name.toLowerCase().includes(query) ||
            (promoter.alias || "").toLowerCase().includes(query) ||
            (promoter.email || "").toLowerCase().includes(query) ||
            (promoter.phone || "").includes(query)
    })

    if (filters.sort === "registrations") {

        filteredPromoters.sort(
            (a, b) => b.stats.registrations - a.stats.registrations
        )

    } else if (filters.sort === "conversion") {

        filteredPromoters.sort(
            (a, b) =>
                Number(b.stats.conversionRate) -
                Number(a.stats.conversionRate)
        )

    } else if (filters.sort === "attendance") {

        filteredPromoters.sort(
            (a, b) => b.stats.attendance - a.stats.attendance
        )

    } else if (filters.sort === "name") {

        filteredPromoters.sort(
            (a, b) => a.name.localeCompare(b.name)
        )
    }

    function handleFilterChange(key, value) {

        setFilters(previous => ({
            ...previous,
            [key]: value
        }))
    }

    function handleResetFilters() {

        setFilters({
            sort: ""
        })
    }

    function hasDuplicateContact(formData, excludedID = null) {

        return promoters.some(promoter =>
            promoter.promoter_id !== excludedID &&
            (
                (
                    formData.email &&
                    promoter.email?.toLowerCase() === formData.email
                ) ||
                (
                    formData.phone &&
                    promoter.phone === formData.phone
                )
            )
        )
    }

    function handleCreatePromoter(formData) {

        if (!canManagePromoters) return

        if (hasDuplicateContact(formData)) {

            alert("A promoter with this email or phone number already exists.")

            return
        }

        const newID = Math.max(
            0,
            ...promoters.map(promoter => promoter.promoter_id)
        ) + 1

        const newPromoter = {
            ...formData,
            promoter_id: newID
        }

        setPromoters(previous => [
            ...previous,
            newPromoter
        ])

        setIsCreateOpen(false)

        setSearch("")

        handleResetFilters()
    }

    function handleEditPromoter(promoter) {

        if (!canManagePromoters) return

        setSelectedPromoterID(null)

        setEditingPromoter(promoter)
    }

    function handleUpdatePromoter(formData) {

        if (!canManagePromoters || !editingPromoter) return

        const promoterID = editingPromoter.promoter_id

        if (hasDuplicateContact(formData, promoterID)) {

            alert("This email or phone number belongs to another promoter.")

            return
        }

        setPromoters(previous =>
            previous.map(promoter =>
                promoter.promoter_id === promoterID
                    ? {
                        ...promoter,
                        ...formData
                    }
                    : promoter
            )
        )

        setGuestLists(previous =>
            previous.map(entry =>
                entry.promoter_id === promoterID
                    ? {
                        ...entry,
                        promoter_name: formData.name
                    }
                    : entry
            )
        )

        setEditingPromoter(null)

        setSelectedPromoterID(promoterID)
    }

    function handleRequestDelete(promoter) {

        if (!canManagePromoters) return

        setSelectedPromoterID(null)

        setDeletingPromoter(promoter)
    }

    function handleDeletePromoter() {

        if (!canManagePromoters || !deletingPromoter) return

        const hasHistory = guestlists.some(
            entry =>
                entry.promoter_id === deletingPromoter.promoter_id
        )

        if (hasHistory) {

            alert("This promoter cannot be deleted because they have registration history.")

            setDeletingPromoter(null)

            return
        }

        setPromoters(previous =>
            previous.filter(
                promoter =>
                    promoter.promoter_id !== deletingPromoter.promoter_id
            )
        )

        setDeletingPromoter(null)
    }

    const columns = [
        {
            key: "name",
            label: "Promoter",
            render: promoter => (
                <div className = "table-primary-cell">

                    <strong>{promoter.name}</strong>

                    <span>
                        {promoter.alias || `Promoter #${promoter.promoter_id}`}
                    </span>

                </div>
            )
        },
        {
            key: "registrations",
            label: "Booked",
            render: promoter => promoter.stats.registrations
        },
        {
            key: "arrivals",
            label: "Arrived",
            render: promoter => promoter.stats.arrivals
        },
        {
            key: "attendance",
            label: "Attendance",
            render: promoter => promoter.stats.attendance
        },
        {
            key: "conversion",
            label: "Conversion",
            render: promoter => (

                <div className = "promoter-table-conversion">

                    <strong>
                        {promoter.stats.conversionRate}%
                    </strong>

                    <div className = "guest-conversion-track">

                        <div
                            className = "guest-conversion-fill"
                            style = {{
                                width: `${promoter.stats.conversionRate}%`,
                                backgroundColor: "#4ade80"
                            }}
                        />

                    </div>

                </div>
            )
        },
        {
            key: "actions",
            label: "Profile",
            render: promoter => (
                <button
                    type = "button"
                    className = "table-action-button"
                    title = "View promoter profile"
                    aria-label = {`View ${promoter.name}'s profile`}
                    onClick = {
                        () => setSelectedPromoterID(promoter.promoter_id)
                    }
                >
                    <ArrowUpRight size = {16} />
                </button>
            )
        }
    ]

    return (
        <div className = "management-page promoters-page">

            <PageHeader
                title = "Promoters"
                description = "Manage your team. Measure their impact."
            >

                {canManagePromoters && (
                    <ActionButton
                        icon = {Plus}
                        onClick = {() => setIsCreateOpen(true)}
                    >
                        Add Promoter
                    </ActionButton>
                )}

            </PageHeader>

            <div className = "dashboard-stats">

                <StatCard
                    title = "Total Promoters"
                    value = {totalPromoters}
                    description = "Registered promoters"
                    icon = {Users}
                    color = "#397bff"
                />

                <StatCard
                    title = "Registrations"
                    value = {totalRegistrations}
                    description = "Total guests booked"
                    icon = {ClipboardList}
                    color = "#ff334b"
                />

                <StatCard
                    title = "Arrivals"
                    value = {totalArrivals}
                    description = {`${totalAttendance} people admitted`}
                    icon = {UserCheck}
                    color = "#4ade80"
                />

                <StatCard
                    title = "Team Conversion"
                    value = {`${conversionRate}%`}
                    description = "Overall conversion rate"
                    icon = {TrendingUp}
                    color = "#ffd230"
                />

            </div>

            <PromoterLeaderboard
                promoters = {promoters}
                guestlists = {guestlists}
                onSelectPromoter = {promoter => setSelectedPromoterID(promoter.promoter_id)}
            />
            <div className = "management-panel">

                <div className = "management-panel-header">

                    <div className = "analytics-heading">

                        <h2>Promoter Directory</h2>

                        <p>
                            Manage your promoter network and track performance.
                        </p>

                    </div>

                    <span className = "management-record-count">

                        {filteredPromoters.length} of {totalPromoters} promoters

                    </span>

                </div>

                <div className = "management-toolbar">

                    <SearchBar
                        value = {search}
                        onChange = {setSearch}
                        placeholder = "Search promoters..."
                    />

                    <FilterBar
                        filters = {promoterFilters}
                        values = {filters}
                        onChange = {handleFilterChange}
                        onReset = {handleResetFilters}
                    />

                </div>

                <DataTable
                    columns = {columns}
                    rows = {filteredPromoters}
                    rowKey = "promoter_id"
                    emptyMessage = "No promoters found"
                    emptyDescription = "Try changing your search or add a new promoter."
                />

            </div>

            {isCreateOpen && (
                <PromoterFormModal
                    isOpen = {true}
                    onClose = {() => setIsCreateOpen(false)}
                    onSubmit = {handleCreatePromoter}
                />
            )}

            {selectedPromoter && (
                <PromoterProfileModal
                    promoter = {selectedPromoter}
                    guestlists = {guestlists}
                    events = {events}
                    onClose = {() => setSelectedPromoterID(null)}
                    onEdit = {handleEditPromoter}
                    onDelete = {handleRequestDelete}
                />
            )}

            {editingPromoter && (
                <PromoterFormModal
                    key = {editingPromoter.promoter_id}
                    isOpen = {true}
                    promoter = {editingPromoter}
                    onClose = {() => setEditingPromoter(null)}
                    onSubmit = {handleUpdatePromoter}
                />
            )}

            <ConfirmDialog
                isOpen = {deletingPromoter !== null}
                onClose = {() => setDeletingPromoter(null)}
                onConfirm = {handleDeletePromoter}
                title = "Delete Promoter"
                message = {`Are you sure you want to delete ${deletingPromoter?.name}? This action cannot be undone.`}
                confirmLabel = "Delete Promoter"
                variant = "danger"
            />

        </div>
    )
}

export default Promoters