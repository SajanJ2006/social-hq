import { useState } from "react";

import Modal from "./Modal";
import FormField from "./FormField";
import ActionButton from "./ActionButton";

const initialForm = {
    name: "",
    alias: "",
    email: "",
    phone: ""
}

function PromoterFormModal({isOpen, onClose, onSubmit, promoter = null}) {

    const isEditing = promoter !== null

    const [form, setForm] = useState(promoter ? {name: promoter.name || "", alias: promoter.alias || "", email: promoter.email || "", phone: promoter.phone || "" } : initialForm)

    function handleChange(event) {

        const { name, value } = event.target

        setForm(previous => ({
            ...previous,
            [name]: value
        }))
    }

    function handleSubmit(event) {

        event.preventDefault()

        const name = form.name.trim()

        let phone = form.phone.replace(/\D/g, "")

        if (phone.length === 11 && phone.startsWith("1")) {

            phone = phone.slice(1)
        }

        if (!name) {

            alert("Please enter the promoter's name.")

            return
        }

        if (phone && phone.length !== 10) {

            alert("Please enter a valid 10-digit phone number.")

            return
        }

        onSubmit({name: name, alias: form.alias.trim(), email: form.email.trim().toLowerCase(), phone: phone})
    }

    return (
        <Modal
            isOpen = {isOpen}
            onClose = {onClose}
            title = {isEditing ? "Edit Promoter" : "Add Promoter"}
            description = "Manage promoter information and contact details."
        >

            <form
                className = "form-layout"
                onSubmit = {handleSubmit}
            >

                <div className = "form-grid">

                    <FormField
                        label = "Full Name"
                        name = "name"
                        value = {form.name}
                        onChange = {handleChange}
                        placeholder = "Full name"
                        required
                    />

                    <FormField
                        label = "Promoter Alias"
                        name = "alias"
                        value = {form.alias}
                        onChange = {handleChange}
                        placeholder = "Optional alias"
                    />

                    <FormField
                        label = "Email Address"
                        name = "email"
                        type = "email"
                        value = {form.email}
                        onChange = {handleChange}
                        placeholder = "promoter@example.com"
                    />

                    <FormField
                        label = "Phone Number"
                        name = "phone"
                        type = "tel"
                        value = {form.phone}
                        onChange = {handleChange}
                        placeholder = "(403) 555-0123"
                    />

                </div>

                <div className = "form-actions">

                    <ActionButton
                        variant = "secondary"
                        onClick = {onClose}
                    >
                        Cancel
                    </ActionButton>

                    <ActionButton type = "submit">

                        {isEditing ? "Save Changes" : "Add Promoter"}

                    </ActionButton>

                </div>

            </form>

        </Modal>
    )
}

export default PromoterFormModal