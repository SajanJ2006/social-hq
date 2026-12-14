import { useState } from "react";

import {Users, ShieldCheck, UserCheck, Building2, Plus, ArrowUpRight } from "lucide-react";

import useDirectory from '../hooks/useDirectory';
import useDeletion from '../hooks/useDeletion';
import { loadStaffDirectory } from '../api/directories';
import { deleteStaff } from '../api/deletions';
import LoadingState from '../components/LoadingState';
import { useAuth } from "../context/AuthContext";
import { ROLES } from "../config/permissions";

import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import ActionButton from "../components/ActionButton";
import SearchBar from "../components/SearchBar";
import FilterBar from "../components/FilterBar";
import DataTable from "../components/DataTable";
import ConfirmDialog from "../components/ConfirmDialog";

import StaffProfileModal from "../components/StaffProfileModal";
import StaffFormModal from "../components/StaffFormModal";
import { createStaff, updateStaff } from '../api/staff';


const emptyDirectory = { staff: [], venues: [] };

function Staff() {

    const { user, request } = useAuth()
    const [selectedStaffID, setSelectedStaffID] = useState(null)

    const directory = useDirectory(request, loadStaffDirectory, emptyDirectory)
    const { staff, venues } = directory.data
    const unavailable = directory.loading || Boolean(directory.error)
    const deletion = useDeletion(member => deleteStaff(request, member), member => {
        directory.setData(previous => ({ ...previous, staff: previous.staff.filter(row => row.staff_id !== member.staff_id) }))
        setSelectedStaffID(null)
    })

    const [search, setSearch] = useState("")
    const [isCreateOpen, setIsCreateOpen] = useState(false)
    const [editingStaff, setEditingStaff] = useState(null)

    const [filters, setFilters] = useState({role: "", venue: ""})

    const isManager = user?.roles?.includes(ROLES.MANAGER)

    const selectedStaff = staff.find(member => member.staff_id === selectedStaffID)


    const totalStaff = staff.length

    const totalManagers = staff.filter(member => member.roles.includes("manager")).length

    const totalDoorStaff = staff.filter(member => member.roles.includes("door_staff")).length

    const assignedVenues = new Set(staff.filter(member => venues.some(venue => venue.venue_id === member.venue_id)).map(member => member.venue_id)).size


    const filteredStaff = staff.filter(member => {

        const fullName = `${member.fname} ${member.lname}`.toLowerCase()

        const query = search.trim().toLowerCase()

        const matchesSearch = fullName.includes(query) || member.email.toLowerCase().includes(query) || member.phone.includes(query)

        const matchesRole = !filters.role || member.roles.includes(filters.role)

        const matchesVenue = !filters.venue || String(member.venue_id) === filters.venue

        return matchesSearch && matchesRole && matchesVenue

    }).sort((a, b) => {

        return a.fname.localeCompare(b.fname)

    })

    function handleFilterChange(key, value) {

        setFilters(previous => ({...previous, [key]: value}))
    }


    function resetFilters() {

        setFilters({role: "", venue: ""})
    }


    async function handleCreateStaff(data) {
        if (!isManager) return
        const saved = await createStaff(request, data)
        directory.setData(previous => ({ ...previous, staff: [...previous.staff, saved] }))
        setIsCreateOpen(false)
        setSearch("")
        resetFilters()
    }
    function handleEditStaff(member) {
        if (!isManager) return
        setSelectedStaffID(null)
        setEditingStaff(member)
    }
    async function handleUpdateStaff(data) {
        if (!isManager || !editingStaff) return
        const saved = await updateStaff(request, editingStaff, data)
        directory.setData(previous => ({ ...previous, staff: previous.staff.map(member => member.staff_id === saved.staff_id ? saved : member) }))
        setEditingStaff(null)
        setSelectedStaffID(saved.staff_id)
    }

    function handleDeleteRequest(member) {
        if (!isManager) return
        setSelectedStaffID(null)
        deletion.open(member)
    }

    const staffFilters = [
        {
            key: "role",
            label: "Role",
            placeholder: "All Roles",
            options: [
                {
                    value: "manager",
                    label: "ADMIN"
                },
                {
                    value: "door_staff",
                    label: "Door Staff"
                }
            ]
        },
        {
            key: "venue",
            label: "Venue",
            placeholder: "All Venues",
            options: venues.map(venue => ({
                value: String(venue.venue_id),
                label: venue.venue_name
            }))
        }
    ]


    const columns = [
        {
            key: "employee",
            label: "Employee",
            render: member => (

                <div className = "staff-identity">

                    <div className = {`staff-avatar staff-${member.role}`}>
                        {member.fname[0]}{member.lname[0]}
                    </div>

                    <div className = "table-primary-cell">

                        <strong>
                            {member.fname} {member.lname}
                        </strong>

                        <span>{member.email}</span>

                    </div>

                </div>
            )
        },
        {
            key: "role",
            label: "Role",
            render: member => (

                <span className = {`staff-role staff-${member.role}`}>

                    {member.roles.map(role => role === "manager" ? "ADMIN" : "Door Staff").join(" / ") || "Staff"}

                </span>
            )
        },
        {
            key: "venue",
            label: "Assigned Venue",
            render: member => {

                const venue = venues.find(
                    venue => venue.venue_id === member.venue_id
                )

                return venue?.venue_name || "Unassigned"
            }
        },
        {
            key: "phone",
            label: "Phone Number"
        },
        {
            key: "hire_date",
            label: "Hire Date",
            render: member => member.hire_date ? new Date(
                `${member.hire_date}T00:00:00`
            ).toLocaleDateString("en-CA", {
                year: "numeric",
                month: "short",
                day: "numeric"
            }) : "Not set"
        },
        {
            key: "actions",
            label: "",
            render: member => (

                <button
                    type = "button"
                    className = "table-action-button"
                    onClick = {() => setSelectedStaffID(member.staff_id)}
                    aria-label = {`View ${member.fname}'s profile`}
                >
                    <ArrowUpRight size = {18} />
                </button>
            )
        }
    ]

    return (

        <div className = "management-page staff-page">

            <PageHeader
                title = "Staff"
                description = "Manage your team and venue assignments."
            >

                {isManager && (

                    <ActionButton
                        icon = {Plus}
                        disabled = {unavailable || venues.length === 0}
                        onClick = {() => setIsCreateOpen(true)}
                    >
                        Add Staff
                    </ActionButton>

                )}

            </PageHeader>


            <div className = "dashboard-stats">

                <StatCard
                    title = "Total Staff"
                    value = {unavailable ? "—" : totalStaff}
                    description = "Registered employees"
                    icon = {Users}
                    color = "397bff"
                />

                <StatCard
                    title = "ADMINs"
                    value = {unavailable ? "—" : totalManagers}
                    description = "Management personnel"
                    icon = {ShieldCheck}
                    color = "#ff334b"
                />

                <StatCard
                    title = "Door Staff"
                    value = {unavailable ? "—" : totalDoorStaff}
                    description = "Check-in personnel"
                    icon = {UserCheck}
                    color = "#ffd230"
                />

                <StatCard
                    title = "Assigned Venues"
                    value = {unavailable ? "—" : assignedVenues}
                    description = "Venues with personnel"
                    icon = {Building2}
                    color = "#4ade80"
                />

            </div>


            {!unavailable && venues.length === 0 && <p className="guest-delete-hint">Create a venue before adding staff.</p>}
            {directory.loading && <LoadingState title="Loading staff…" />}
            {directory.error && <div role="alert"><p>{directory.error}</p><ActionButton onClick={directory.retry}>Retry</ActionButton></div>}
            <section className = "management-panel">

                <div className = "management-panel-header">

                    <div className = "analytics-heading">

                        <h2>Staff Directory</h2>

                        <p>Manage your venue personnel.</p>

                    </div>

                    <span className = "management-record-count">
                        {unavailable ? "—" : filteredStaff.length} staff members
                    </span>

                </div>


                <div className = "management-toolbar">

                    <SearchBar
                        value = {search}
                        onChange = {setSearch}
                        placeholder = "Search staff..."
                    />

                    <FilterBar
                        filters = {staffFilters}
                        values = {filters}
                        onChange = {handleFilterChange}
                        onReset = {resetFilters}
                    />

                </div>


                {!unavailable && <DataTable
                    columns = {columns}
                    rows = {filteredStaff}
                    rowKey = "staff_id"
                    emptyMessage = "No staff members found"
                    emptyDescription = "Add a staff member or adjust your filters."
                />}

            </section>


            {selectedStaff && (

                <StaffProfileModal
                    staffMember = {selectedStaff}
                    venues = {venues}
                    onClose = {() => setSelectedStaffID(null)}
                    onEdit = {isManager ? handleEditStaff : undefined}
                    onDelete = {handleDeleteRequest}
                />

            )}


            {isManager && isCreateOpen && <StaffFormModal venues={venues} onClose={() => setIsCreateOpen(false)} onSubmit={handleCreateStaff} />}
            {isManager && editingStaff && <StaffFormModal staffMember={editingStaff} venues={venues}
                onClose={() => { setSelectedStaffID(editingStaff.staff_id); setEditingStaff(null) }} onSubmit={handleUpdateStaff} />}

            <ConfirmDialog isOpen={deletion.target !== null} onClose={deletion.close} onConfirm={deletion.confirm}
                title="Delete Staff Member" confirmLabel="Delete Staff"
                message={`Remove ${deletion.target?.fname || ""} ${deletion.target?.lname || ""} from staff? Events assigned to them prevent deletion. Contact details, other profiles and the sign-in account are preserved.`}
                loading={deletion.pending} error={deletion.error} />

        </div>
    )
}


export default Staff