import { useState } from "react";
import { Plus, Save } from "lucide-react";
import Modal from "./Modal";
import FormField from "./FormField";
import ActionButton from "./ActionButton";

const initialForm = {
    fname: "",
    lname: "",
    email: "",
    phone: "",
    role: "door_staff",
    venue_id: "",
    hire_date: "",
}

const roleOptions = [{value: "manager", label: "Manager"}, {value: "door_staff", label: "Door Staff"}]

function StaffFormModal({staffMember = null, venues, onClose, onSubmit}) {
    
    const isEditing = staffMember !== null

    const [form, setForm] = useState(staffMember ? {...staffMember, venue_id: String(staffMember.venue_id)} : initialForm)

    function handleChange(event) {
        
        const { name, value } = event.target 

        setForm(previous => ({...previous, [name]: value}))
    }

    function handleSubmit(event) {
        
        event.preventDefault()

        const fname = form.fname.trim()
        const lname = form.lname.trim()
        const email = form.email.trim().toLowerCase()
        const phone = form.phone.replace(/\D/g, "")
        const venueID = Number(form.venue_id)

        if (!fname || !lname || !email) {
            alert("Please complete all of the red fields!")
            return
        }

        if (phone.length !== 10) {
            alert("Please enter a valid 10 digit phone number!")
            return
        }

        if (!venues.some(venue => venue.venue_id === venueID)) {
            alert("Please select a valid venue!")
            return
        }

        if (!roleOptions.some(option => option.value === form.role)) {
            alert("Please select a valid staff role!")
            return
        }

        if (!form.hire_date) {
            alert("Please enter a hire date!")
            return
        }

        onSubmit({fname, lname, email, phone, role: form.role, venue_id: venueID, hire_date: form.hire_date})

    }

    return (

        <Modal
            isOpen = {true}
            onClose = {onClose}
            title = {isEditing ? "Edit Staff Member" : "Add Staff Member"}
            description = "Manage employee information and venue assignments."
        >

            <form
                clasName = "form-layout"
                onSubmit = {handleSubmit}
            >

                <div className = "form-grid">

                    <FormField
                        label= "First Name"
                        name = "fname"
                        value = {form.fname}
                        onChange = {handleChange}
                        placeholder = "First Name"
                        required
                    />

                    <FormField
                        label = "Last Name"
                        name = "lname"
                        value = {form.lname}
                        onChange = {handleChange}
                        placeholder = "Last name"
                        required
                    />

                    <FormField
                        label = "Email Address"
                        name = "email"
                        type = "email"
                        value = {form.email}
                        onChange = {handleChange}
                        placeholder = "employee@email.com"
                        required
                    />

                    <FormField
                        label = "Phone Number"
                        name = "phone"
                        type = "tel"
                        value = {form.phone}
                        onChange = {handleChange}
                        placeholder = "4035550000"
                        required
                    />

                    <FormField
                        label = "Staff Role"
                        name = "role"
                        type = "select"
                        value = {form.role}
                        onChange = {handleChange}
                        options = {roleOptions}
                        required
                    />

                    <FormField
                        label = "Assigned Venue"
                        name = "venue_id"
                        type = "select"
                        value = {form.venue_id}
                        onChange = {handleChange}
                        options = {[{value: "", label: "Select a venue"}, ...venues.map(venue => ({value: venue.venue_id, label: venue.venue_name}))]}
                        required
                    />

                    <FormField
                        label = "Hire Date"
                        name = "hire_date"
                        type = "date"
                        value = {form.hire_date}
                        onChange = {handleChange}
                        required
                    />

                </div>


                <div className = "form-actions">

                    <ActionButton
                        variant = "secondary"
                        onClick = {onClose}
                    >
                        Cancel
                    </ActionButton>

                    <ActionButton
                        type = "submit"
                        icon = {isEditing ? Save : Plus}
                    >
                        {isEditing ? "Save Changes" : "Add Staff"}
                    </ActionButton>

                </div>

            </form>

        </Modal>
    )
}


export default StaffFormModal