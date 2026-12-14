import ConfirmDialog from '../components/ConfirmDialog';
import useDeletion from '../hooks/useDeletion';
import { deletePromoter } from '../api/deletions';
import { useEffect, useState } from "react";

import { Plus, Users, ClipboardList, UserCheck, TrendingUp, ArrowUpRight } from "lucide-react";

import { loadPromoters, loadPromoterProfile, createPromoter, updatePromoter } from "../api/promoterPerformance";
import LoadingState from "../components/LoadingState";
import { useAuth } from "../context/AuthContext";
import { ROLES } from "../config/permissions";

import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import ActionButton from "../components/ActionButton";
import SearchBar from "../components/SearchBar";
import FilterBar from "../components/FilterBar";
import DataTable from "../components/DataTable";

import PromoterLeaderboard from "../components/PromoterLeaderboard";
import PromoterFormModal from "../components/PromoterFormModal";
import PromoterProfileModal from "../components/PromoterProfileModal";

import { getPromoterStats, getPromoterRankings } from "../utils/promoterAnalytics";

function PromotersContent() {

    const { user, request } = useAuth()
    const [isCreateOpen,setIsCreateOpen] = useState(false)
    const [editingPromoter,setEditingPromoter] = useState(null)
    const [profile, setProfile] = useState(null)
    const [selectedPromoterID, setSelectedPromoterID] = useState(null)

    const [promoters, setPromoters] = useState([])
    const deletion = useDeletion(target => deletePromoter(request, target), target => {
        setPromoters(previous => previous.filter(row => row.promoter_id !== target.promoter_id));
        setSelectedPromoterID(null); setProfile(null);
    });

    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState("")
    const [reload, setReload] = useState(0)
    const [profileLoading, setProfileLoading] = useState(false)
    const [profileError, setProfileError] = useState("")
    const [profileReload, setProfileReload] = useState(0)

    useEffect(() => {
        let active = true
        loadPromoters(request).then(saved => {
            if (active) { setPromoters(saved); setLoadError("") }
        }).catch(error => {
            if (active) { setPromoters([]); setLoadError(error.message) }
        }).finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [request, reload])

    const canManagePromoters = user?.roles?.includes(ROLES.MANAGER)

    const [search, setSearch] = useState("")

    const [filters, setFilters] = useState({sort: ""})


    useEffect(() => {
        if (selectedPromoterID === null) return
        let active = true
        loadPromoterProfile(request, selectedPromoterID).then(saved => {
            if (active) {
                setProfile(saved); setProfileError("")
                setPromoters(previous => previous.map(promoter => promoter.promoter_id === saved.promoter_id ? saved : promoter))
            }
        }).catch(error => { if (active) setProfileError(error.message) })
          .finally(() => { if (active) setProfileLoading(false) })
        return () => { active = false }
    }, [request, selectedPromoterID, profileReload])

    const selectedPromoter = profile?.promoter_id === selectedPromoterID ? profile : promoters.find(promoter => promoter.promoter_id === selectedPromoterID)
    const unavailable = loading || Boolean(loadError)
    const promoterStats = promoters.map(promoter => ({ ...promoter, stats: getPromoterStats(promoter) }))
    const totalPromoters = unavailable ? "—" : promoters.length
    const totalRegistrations = unavailable ? "—" : promoterStats.reduce((total, promoter) => total + promoter.stats.registrations, 0)
    const totalArrivals = unavailable ? "—" : promoterStats.reduce((total, promoter) => total + promoter.stats.arrivals, 0)
    const totalAttendance = promoterStats.some(promoter => promoter.stats.attendance === null) ? null : promoterStats.reduce((total, promoter) => total + promoter.stats.attendance, 0)
    const conversionRate = unavailable ? "—" : totalRegistrations > 0 ? `${(totalArrivals / totalRegistrations * 100).toFixed(1)}%` : "0.0%"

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

    const filteredPromoters = getPromoterRankings(promoters).filter(promoter => {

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
            (a, b) => (b.stats.attendance ?? -1) - (a.stats.attendance ?? -1)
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

    function handleSelectPromoter(promoter) {
        setProfile(null)
        setProfileError("")
        setProfileLoading(true)
        setSelectedPromoterID(promoter.promoter_id)
    }

    async function handleCreatePromoter(data) {
        if (!canManagePromoters) return
        const saved = await createPromoter(request,data)
        setPromoters(previous => [...previous,saved])
        setIsCreateOpen(false)
        setSearch("")
        handleResetFilters()
    }
    function handleEditPromoter(promoter) {
        if (!canManagePromoters) return
        setSelectedPromoterID(null)
        setEditingPromoter(promoter)
    }
    async function handleUpdatePromoter(data) {
        if (!canManagePromoters || !editingPromoter) return
        const saved = await updatePromoter(request,editingPromoter,data)
        setPromoters(previous => previous.map(row => row.promoter_id === saved.promoter_id ? saved : row))
        setEditingPromoter(null)
        handleSelectPromoter(saved)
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
            render: promoter => promoter.stats.attendance ?? "—"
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
                    onClick = {() => handleSelectPromoter(promoter)}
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
                        disabled = {unavailable}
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
                    description = {unavailable ? "Attendance unavailable" : totalAttendance === null ? "Admitted total unavailable" : `${totalAttendance} people admitted`}
                    icon = {UserCheck}
                    color = "#4ade80"
                />

                <StatCard
                    title = "Team Conversion"
                    value = {conversionRate}
                    description = "Overall conversion rate"
                    icon = {TrendingUp}
                    color = "#ffd230"
                />

            </div>



            {!unavailable && <PromoterLeaderboard
                promoters = {promoters}
                onSelectPromoter = {handleSelectPromoter}
            />}
            <div className = "management-panel">

                <div className = "management-panel-header">

                    <div className = "analytics-heading">

                        <h2>Promoter Directory</h2>

                        <p>
                            Manage your promoter network and track performance.
                        </p>

                    </div>

                    <span className = "management-record-count">

                        {unavailable ? "—" : `${filteredPromoters.length} of ${promoters.length} promoters`}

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

                {loading ? <LoadingState title="Loading promoters…" /> : loadError ? (
                    <div role="alert"><p>{loadError}</p><ActionButton onClick={() => { setLoading(true); setReload(value => value + 1) }}>Retry</ActionButton></div>
                ) : <DataTable
                    columns = {columns}
                    rows = {filteredPromoters}
                    rowKey = "promoter_id"
                    emptyMessage = "No promoters found"
                    emptyDescription = "Try changing your search or ask an ADMIN to configure promoter records."
                />}

            </div>

            {selectedPromoter && (
                <PromoterProfileModal
                    promoter = {selectedPromoter}
                    history = {profile?.events ?? []}
                    loading = {profileLoading}
                    error = {profileError}
                    onRetry = {() => { setProfileLoading(true); setProfileReload(value => value + 1) }}
                    onClose = {() => setSelectedPromoterID(null)}
                    onEdit = {canManagePromoters ? handleEditPromoter : undefined}
                    onDelete = {canManagePromoters ? promoter => { setSelectedPromoterID(null); deletion.open(promoter) } : undefined}
                />
            )}


            {canManagePromoters && isCreateOpen && <PromoterFormModal isOpen onClose={() => setIsCreateOpen(false)} onSubmit={handleCreatePromoter} />}
            {canManagePromoters && editingPromoter && <PromoterFormModal key={editingPromoter.promoter_id} isOpen promoter={editingPromoter}
                onClose={() => { const original=editingPromoter;setEditingPromoter(null);handleSelectPromoter(original) }} onSubmit={handleUpdatePromoter} />}

      <ConfirmDialog isOpen={deletion.target !== null} onClose={deletion.close} onConfirm={deletion.confirm}
        title="Delete Promoter" message={`Delete ${deletion.target?.name || "this promoter"}? Registrations or reservations prevent deletion. Contact details, other roles and the sign-in account are preserved.`} confirmLabel="Delete Promoter"
        loading={deletion.pending} error={deletion.error} />
        </div>
    )
}

function Promoters() {
    const {user} = useAuth()
    return <PromotersContent key={`${user?.person_id}:${user?.roles?.join(',')}:${user?.promoterID}`} />
}
export default Promoters