import { useRef, useState } from "react";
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
    password: "",
}

const roleOptions = [{value: "manager", label: "ADMIN"}, {value: "door_staff", label: "Door Staff"}]

function StaffFormModal({staffMember = null, venues, onClose, onSubmit}) {

    const isEditing = staffMember !== null

    const [form, setForm] = useState(staffMember ? {...staffMember, venue_id: staffMember.venue_id == null ? "" : String(staffMember.venue_id), hire_date: staffMember.hire_date ?? "", password: ""} : initialForm)

    const [saving, setSaving] = useState(false)
    const [error, setError] = useState("")
    const inFlight = useRef(false)

    function handleClose() {
        if (!inFlight.current) onClose()
    }

    async function save(data) {
        if (inFlight.current) return
        inFlight.current = true
        setSaving(true)
        setError("")
        try {
            await onSubmit(data)
        } catch (failure) {
            setError(failure.message + ((!failure.status || failure.status >= 500)
                ? " Reload the directory to check saved state before trying again." : ""))
        } finally {
            inFlight.current = false
            setSaving(false)
        }
    }

    function handleChange(event) {

        setError("")
        const { name, value } = event.target

        setForm(previous => ({...previous, [name]: value}))
    }

    function handleSubmit(event) {

        event.preventDefault()
        if (inFlight.current) return

        const fname = form.fname.trim()
        const lname = form.lname.trim()
        const email = form.email.trim().toLowerCase()
        let phone = form.phone.replace(/\D/g, "")
        if (phone.length === 11 && phone.startsWith("1")) phone = phone.slice(1)
        const venueID = Number(form.venue_id)

        if (!fname || !lname || !email) {
            setError("Please complete all of the red fields!")
            return
        }

        if (phone.length !== 10) {
            setError("Please enter a valid 10 digit phone number!")
            return
        }

        if (!venues.some(venue => venue.venue_id === venueID)) {
            setError("Please select a valid venue!")
            return
        }

        if (!roleOptions.some(option => option.value === form.role)) {
            setError("Please select a valid staff role!")
            return
        }

        if (!form.hire_date) {
            setError("Please enter a hire date!")
            return
        }

        if ((!isEditing || form.password) && (form.password.length < 8 || form.password.length > 1024)) {
            setError("Passwords must contain between 8 and 1024 characters.")
            return
        }
        void save({fname, lname, email, phone, role: form.role, venue_id: venueID, hire_date: form.hire_date,
            ...((!isEditing || form.password) && {password: form.password})})

    }

    return (

        <Modal
            isOpen = {true}
            onClose = {handleClose}
            title = {isEditing ? "Edit Staff Member" : "Add Staff Member"}
            description = "Manage employee information and venue assignments."
        >

            <form
                className = "form-layout"
                onSubmit = {handleSubmit}
                aria-busy = {saving}
            >

                <div className = "form-grid">

                    <FormField
                        label= "First Name"
                        name = "fname"
                        maxLength = {50}
                        value = {form.fname}
                        onChange = {handleChange}
                        placeholder = "First Name"
                        disabled = {saving}
                        required
                    />

                    <FormField
                        label = "Last Name"
                        name = "lname"
                        maxLength = {50}
                        value = {form.lname}
                        onChange = {handleChange}
                        placeholder = "Last name"
                        disabled = {saving}
                        required
                    />

                    <FormField
                        label = "Email Address"
                        name = "email"
                        maxLength = {100}
                        type = "email"
                        value = {form.email}
                        onChange = {handleChange}
                        placeholder = "employee@email.com"
                        disabled = {saving}
                        required
                    />

                    <FormField
                        label = "Phone Number"
                        name = "phone"
                        type = "tel"
                        value = {form.phone}
                        onChange = {handleChange}
                        placeholder = "4035550000"
                        disabled = {saving}
                        required
                    />

                    <FormField
                        label = "Staff Role"
                        name = "role"
                        type = "select"
                        value = {form.role}
                        onChange = {handleChange}
                        options = {roleOptions}
                        disabled = {saving}
                        required
                    />

                    <FormField
                        label = "Assigned Venue"
                        name = "venue_id"
                        type = "select"
                        value = {form.venue_id}
                        onChange = {handleChange}
                        options = {venues.map(venue => ({value: venue.venue_id, label: venue.venue_name}))}
                        placeholder = "Select a venue"
                        disabled = {saving}
                        required
                    />

                    <FormField
                        label = "Hire Date"
                        name = "hire_date"
                        type = "date"
                        value = {form.hire_date}
                        onChange = {handleChange}
                        disabled = {saving}
                        required
                    />

                    <FormField
                        label={isEditing ? "New Password" : "Password"}
                        name="password"
                        type="password"
                        value={form.password}
                        onChange={handleChange}
                        minLength={8}
                        maxLength={1024}
                        autoComplete="new-password"
                        disabled={saving}
                        required={!isEditing}
                        hint={isEditing ? "Leave blank to keep the existing password. Set a password if this profile has no sign-in account." : "At least 8 characters. Creates the staff sign-in account."}
                    />
                </div>


                {error && <p className="form-error" role="alert">{error}</p>}
                <div className = "form-actions">

                    <ActionButton
                        variant = "secondary"
                        onClick = {handleClose}
                        disabled = {saving}
                    >
                        Cancel
                    </ActionButton>

                    <ActionButton
                        type = "submit"
                        loading = {saving}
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
