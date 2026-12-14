import { Phone, Mail, Building2, CalendarDays, Pencil, Trash2 } from "lucide-react"

import Modal from "./Modal"
import ActionButton from "./ActionButton"

function StaffProfileModal({staffMember, venues, onClose, onEdit, onDelete}) {

    const venue = venues.find(venue => venue.venue_id === staffMember.venue_id) 

    const fullName = `${staffMember.fname} ${staffMember.lname}`

    const initials = `${staffMember.fname[0]}${staffMember.lname[0]}`

    const roleLabel = staffMember.roles?.map(role => role === "manager" ? "Manager" : "Door Staff").join(" / ") || "Staff"

    const hireDate = staffMember.hire_date ? new Date( `${staffMember.hire_date}T00:00:00`).toLocaleDateString("en-CA", {year: "numeric", month: "long", day: "numeric"}) : "Not set"

    return (

        <Modal
            isOpen = {true}
            onClose = {onClose}
            title = "Staff Profile"
            description = {`Social HQ / Staff #${staffMember.staff_id}`}
        >

            <div className = "guest-profile">

                <div className = "staff-profile-heading">

                    <div className = {`staff-avatar staff-avatar-large staff-${staffMember.role}`}>
                        {initials}
                    </div>

                    <div>

                        <h2>{fullName}</h2>

                        <span className = {`staff-role staff-${staffMember.role}`}>
                            {roleLabel}
                        </span>
               
                    </div>
               
                </div>

                <div className = "guest-profile-section">
                    
                    <h3>Employee Information</h3>

                    <div className = "staff-contact-grid">

                        <div className = "staff-contact-item">
                            <Mail size = {18} />

                            <div>
                                <span>Email Address</span>
                                <strong>{staffMember.email}</strong>
                            </div>

                        </div>

                        <div className = "staff-contact-item">
                            <Phone size = {18} />

                            <div>
                                <span>Phone Number</span>
                                <strong>{staffMember.phone}</strong>

                            </div>

                        </div>

                        <div className = "staff-contact-item">
                            <Building2 size = {18} />
                            
                            <div>
                                <span>Assigned Venue</span>
                                
                                <strong>
                                    {venue?.venue_name || "Unassigned"}
                                </strong>
                            
                            </div>
                        
                        </div>

                        <div className = "staff-contact-item">
                            <CalendarDays size = {18} />
                            <div>
                                <span>Hire Date</span>
                                <strong>{hireDate}</strong>
                            </div>
                        </div>

                    </div>

                </div>


                <div className = "form-actions">

                    <ActionButton
                        variant = "danger"
                        icon = {Trash2}
                        onClick = {() => onDelete(staffMember)}
                    >
                        Delete Staff
                    </ActionButton>

                    <ActionButton
                        icon = {Pencil}
                        disabled = {!onEdit}
                        onClick = {() => onEdit?.(staffMember)}
                    >
                        Edit Profile
                    </ActionButton>

                </div>

            </div>

        </Modal>
    )
}

export default StaffProfileModal