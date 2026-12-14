import { useRef, useState } from "react";

import Modal from "./Modal";
import FormField from "./FormField";
import ActionButton from "./ActionButton";

const initialForm = {
    fname: "",
    lname: "",
    phone: "",
    email: "",
    birthday: "",
    notes: ""
}

function GuestFormModal({ isOpen, onClose, onSubmit, guest = null }) {

    const isEditing = guest !== null
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState("")
    const inFlight = useRef(false)

    const [form, setForm] = useState(
        guest ? {
            fname: guest.fname || "",
            lname: guest.lname || "",
            phone: guest.phone || "",
            email: guest.email || "",
            birthday: guest.birthday || "",
            notes: guest.notes || ""
        } : initialForm
    )

    function handleChange(event) {

        const { name, value } = event.target
        setError("")

        setForm(previous => ({
            ...previous,
            [name]: value
        }))
    }

    function handleClose() {

        if (inFlight.current) return
        setForm(initialForm)

        onClose()
    }

    async function handleSubmit(event) {

        event.preventDefault()
        if (inFlight.current) return

        const fname = form.fname.trim()

        const lname = form.lname.trim()

        let phone = form.phone.replace(/\D/g, "")

        if (phone.length === 11 && phone.startsWith("1")) {

            phone = phone.slice(1)
        }

        if (!fname || !lname) {

            setError("Please enter the guest's full name.")

            return
        }

        if (phone.length !== 10) {

            setError("Please enter a valid 10-digit phone number.")

            return
        }

        inFlight.current = true
        setSaving(true)
        setError("")
        try {
            await onSubmit({
                fname: fname,
                lname: lname,
                phone: phone,
                email: form.email.trim().toLowerCase() || null,
                birthday: form.birthday || null,
                notes: form.notes.trim()
            })
        } catch (failure) {
            setError(failure.message + ((!failure.status || failure.status >= 500)
                ? " Reload the guest list before retrying if the request may have reached the server."
                : ""))
        } finally {
            inFlight.current = false
            setSaving(false)
        }
    }

    return (
        <Modal
            isOpen = {isOpen}
            onClose = {handleClose}
            title = {isEditing ? "Edit Guest Profile" : "Add Guest"}
            description = "Manage guest contact information and personal details."
        >

            <form
                className = "form-layout"
                onSubmit = {handleSubmit}
                aria-busy = {saving}
            >

                <div className = "form-grid">

                    <FormField
                        label = "First Name"
                        name = "fname"
                        disabled = {saving}
                        maxLength = {50}
                        value = {form.fname}
                        onChange = {handleChange}
                        placeholder = "First name"
                        required
                    />

                    <FormField
                        label = "Last Name"
                        name = "lname"
                        disabled = {saving}
                        maxLength = {50}
                        value = {form.lname}
                        onChange = {handleChange}
                        placeholder = "Last name"
                        required
                    />

                    <FormField
                        label = "Phone Number"
                        name = "phone"
                        disabled = {saving}
                        type = "tel"
                        value = {form.phone}
                        onChange = {handleChange}
                        placeholder = "(403) 555-0123"
                        required
                    />

                    <FormField
                        label = "Email Address"
                        name = "email"
                        disabled = {saving}
                        maxLength = {100}
                        type = "email"
                        value = {form.email}
                        onChange = {handleChange}
                        placeholder = "guest@example.com"
                    />

                    <FormField
                        label = "Birthday"
                        name = "birthday"
                        disabled = {saving}
                        type = "date"
                        value = {form.birthday}
                        onChange = {handleChange}
                        max = {new Date().toLocaleDateString("en-CA")}
                    />

                </div>

                <FormField
                    label = "Guest Notes"
                    name = "notes"
                    disabled = {saving}
                    maxLength = {500}
                    type = "textarea"
                    value = {form.notes}
                    onChange = {handleChange}
                    placeholder = "Preferences, VIP information or additional details..."
                    rows = {4}
                />

                {error && <p className="form-error" role="alert">{error}</p>}

                <div className = "form-actions">

                    <ActionButton
                        variant = "secondary"
                        onClick = {handleClose}
                        disabled = {saving}
                    >
                        Cancel
                    </ActionButton>

                    <ActionButton type = "submit" loading = {saving}>

                        {isEditing ? "Save Changes" : "Add Guest"}

                    </ActionButton>

                </div>

            </form>

        </Modal>
    )
}

export default GuestFormModal