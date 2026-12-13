import { useState } from "react";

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

        setForm(previous => ({
            ...previous,
            [name]: value
        }))
    }

    function handleClose() {

        setForm(initialForm)

        onClose()
    }

    function handleSubmit(event) {

        event.preventDefault()

        const fname = form.fname.trim()

        const lname = form.lname.trim()

        let phone = form.phone.replace(/\D/g, "")

        if (phone.length === 11 && phone.startsWith("1")) {

            phone = phone.slice(1)
        }

        if (!fname || !lname) {

            alert("Please enter the guest's full name.")

            return
        }

        if (phone.length !== 10) {

            alert("Please enter a valid 10-digit phone number.")

            return
        }

        onSubmit({
            fname: fname,
            lname: lname,
            phone: phone,
            email: form.email.trim().toLowerCase(),
            birthday: form.birthday,
            notes: form.notes.trim()
        })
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
            >

                <div className = "form-grid">

                    <FormField
                        label = "First Name"
                        name = "fname"
                        value = {form.fname}
                        onChange = {handleChange}
                        placeholder = "First name"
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
                        label = "Phone Number"
                        name = "phone"
                        type = "tel"
                        value = {form.phone}
                        onChange = {handleChange}
                        placeholder = "(403) 555-0123"
                        required
                    />

                    <FormField
                        label = "Email Address"
                        name = "email"
                        type = "email"
                        value = {form.email}
                        onChange = {handleChange}
                        placeholder = "guest@example.com"
                    />

                    <FormField
                        label = "Birthday"
                        name = "birthday"
                        type = "date"
                        value = {form.birthday}
                        onChange = {handleChange}
                        max = {new Date().toLocaleDateString("en-CA")}
                    />

                </div>

                <FormField
                    label = "Guest Notes"
                    name = "notes"
                    type = "textarea"
                    value = {form.notes}
                    onChange = {handleChange}
                    placeholder = "Preferences, VIP information or additional details..."
                    rows = {4}
                />

                <div className = "form-actions">

                    <ActionButton
                        variant = "secondary"
                        onClick = {handleClose}
                    >
                        Cancel
                    </ActionButton>

                    <ActionButton type = "submit">

                        {isEditing ? "Save Changes" : "Add Guest"}

                    </ActionButton>

                </div>

            </form>

        </Modal>
    )
}

export default GuestFormModal