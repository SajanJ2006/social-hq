import { useState } from "react";

import {Users, ShieldCheck, UserCheck, Building2, Plus, ArrowUpRight } from "lucide-react";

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

import StaffFormModal from "../components/StaffFormModal";
import StaffProfileModal from "../components/StaffProfileModal";


function Staff() {

    const { user } = useAuth()

    const { staff, setStaff, venues, guests, promoters } = useData()

    const [search, setSearch] = useState("")

    const [filters, setFilters] = useState({role: "", venue: ""})

    const [isCreateOpen, setIsCreateOpen] = useState(false)

    const [selectedStaffID, setSelectedStaffID] = useState(null)

    const [editingStaff, setEditingStaff] = useState(null)

    const [deletingStaff, setDeletingStaff] = useState(null)


    const isManager = user?.role === ROLES.MANAGER

    const selectedStaff = staff.find(member => member.staff_id === selectedStaffID)


    const totalStaff = staff.length

    const totalManagers = staff.filter(member => member.role === "manager").length

    const totalDoorStaff = staff.filter(member => member.role === "door_staff").length

    const assignedVenues = new Set(staff.filter(member => venues.some(venue => venue.venue_id === member.venue_id)).map(member => member.venue_id)).size


    const filteredStaff = staff.filter(member => {

        const fullName = `${member.fname} ${member.lname}`.toLowerCase()

        const query = search.trim().toLowerCase()

        const matchesSearch = fullName.includes(query) || member.email.toLowerCase().includes(query) || member.phone.includes(query)

        const matchesRole = !filters.role || member.role === filters.role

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


    function hasDuplicateContact(formData, excludedID = null) {

        return staff.some(member => member.staff_id !== excludedID && (member.email.toLowerCase() === formData.email || member.phone === formData.phone))
    }


    function handleCreateStaff(formData) {

        if (!isManager) return

        if (hasDuplicateContact(formData)) {

            alert("A staff member with this email or phone number already exists.")
            return
        }

        const nextStaffID = Math.max(0, ...staff.map(member => member.staff_id)) + 1

        const nextPersonID = Math.max(0, ...staff.map(member => member.person_id || 0), ...guests.map(guest => guest.person_id || 0), ...promoters.map(promoter => promoter.person_id || 0)) + 1

        const newStaff = {...formData, staff_id: nextStaffID, person_id: nextPersonID}

        setStaff(previous => [...previous, newStaff])

        setIsCreateOpen(false)
        setSearch("")
        resetFilters()
    }


    function handleEditStaff(member) {

        if (!isManager) return

        setSelectedStaffID(null)
        setEditingStaff(member)
    }


    function handleUpdateStaff(formData) {

        if (!isManager || !editingStaff) return

        if (hasDuplicateContact(formData, editingStaff.staff_id)) {

            alert("Another staff member already uses this email or phone number.")
            return
        }

        setStaff(previous => previous.map(member =>

            member.staff_id === editingStaff.staff_id ? {...member, ...formData} : member))

        setSelectedStaffID(editingStaff.staff_id)
        setEditingStaff(null)
    }


    function handleDeleteRequest(member) {

        if (!isManager) return

        setSelectedStaffID(null)
        setDeletingStaff(member)
    }


    function handleDeleteStaff() {

        if (!isManager || !deletingStaff) return

        setStaff(previous => previous.filter(member => member.staff_id !== deletingStaff.staff_id))

        setDeletingStaff(null)
        setSelectedStaffID(null)
    }

    const staffFilters = [
        {
            key: "role",
            label: "Role",
            placeholder: "All Roles",
            options: [
                {
                    value: "manager",
                    label: "Manager"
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

                    {member.role === "manager"
                        ? "Manager"
                        : "Door Staff"}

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
            render: member => new Date(
                `${member.hire_date}T00:00:00`
            ).toLocaleDateString("en-CA", {
                year: "numeric",
                month: "short",
                day: "numeric"
            })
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
                        onClick = {() => setIsCreateOpen(true)}
                    >
                        Add Staff
                    </ActionButton>

                )}

            </PageHeader>


            <div className = "dashboard-stats">

                <StatCard
                    title = "Total Staff"
                    value = {totalStaff}
                    description = "Registered employees"
                    icon = {Users}
                    color = "397bff"
                />

                <StatCard
                    title = "Managers"
                    value = {totalManagers}
                    description = "Management personnel"
                    icon = {ShieldCheck}
                    color = "#ff334b"
                />

                <StatCard
                    title = "Door Staff"
                    value = {totalDoorStaff}
                    description = "Check-in personnel"
                    icon = {UserCheck}
                    color = "#ffd230"
                />

                <StatCard
                    title = "Assigned Venues"
                    value = {assignedVenues}
                    description = "Venues with personnel"
                    icon = {Building2}
                    color = "#4ade80"
                />

            </div>


            <section className = "management-panel">

                <div className = "management-panel-header">

                    <div className = "analytics-heading">

                        <h2>Staff Directory</h2>

                        <p>Manage your venue personnel.</p>

                    </div>

                    <span className = "management-record-count">
                        {filteredStaff.length} staff members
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


                <DataTable
                    columns = {columns}
                    rows = {filteredStaff}
                    rowKey = "staff_id"
                    emptyMessage = "No staff members found"
                    emptyDescription = "Add a staff member or adjust your filters."
                />

            </section>


            {isManager && isCreateOpen && (

                <StaffFormModal
                    venues = {venues}
                    onClose = {() => setIsCreateOpen(false)}
                    onSubmit = {handleCreateStaff}
                />

            )}


            {selectedStaff && (

                <StaffProfileModal
                    staffMember = {selectedStaff}
                    venues = {venues}
                    onClose = {() => setSelectedStaffID(null)}
                    onEdit = {handleEditStaff}
                    onDelete = {handleDeleteRequest}
                />

            )}


            {isManager && editingStaff && (

                <StaffFormModal
                    staffMember = {editingStaff}
                    venues = {venues}
                    onClose = {() => {
                        setSelectedStaffID(editingStaff.staff_id)
                        setEditingStaff(null)
                    }}
                    onSubmit = {handleUpdateStaff}
                />

            )}


            <ConfirmDialog
                isOpen = {deletingStaff !== null}
                onClose = {() => {
                    setSelectedStaffID(deletingStaff?.staff_id || null)
                    setDeletingStaff(null)
                }}
                onConfirm = {handleDeleteStaff}
                title = "Delete Staff Member"
                message = {`Are you sure you want to remove ${deletingStaff?.fname || ""} ${deletingStaff?.lname || ""} from your staff directory?`}
                confirmLabel = "Delete Staff"
                variant = "danger"
            />

        </div>
    )
}


export default Staff