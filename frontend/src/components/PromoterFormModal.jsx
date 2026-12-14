import { useRef, useState } from "react";

import Modal from "./Modal";
import FormField from "./FormField";
import ActionButton from "./ActionButton";

const initialForm = {
    name: "",
    alias: "",
    email: "",
    phone: "",
    password: ""
}

function PromoterFormModal({isOpen, onClose, onSubmit, promoter = null}) {

    const isEditing = promoter !== null

    const [form, setForm] = useState(promoter ? {name: promoter.name || "", alias: promoter.alias || "", email: promoter.email || "", phone: promoter.phone || "", password: "" } : initialForm)

    const [saving,setSaving] = useState(false)
    const [error,setError] = useState("")
    const inFlight = useRef(false)
    function handleClose() { if (!inFlight.current) onClose() }
    async function save(data) {
        if (inFlight.current) return
        inFlight.current = true
        setSaving(true)
        setError("")
        try { await onSubmit(data) }
        catch (failure) {
            setError(failure.message + ((!failure.status || failure.status >= 500)
                ? " Reload the directory to check saved state before trying again." : ""))
        } finally { inFlight.current = false; setSaving(false) }
    }

    function handleChange(event) {

        setError("")
        const { name, value } = event.target

        setForm(previous => ({
            ...previous,
            [name]: value
        }))
    }

    function handleSubmit(event) {

        event.preventDefault()
        if (inFlight.current) return

        const name = form.name.trim()

        let phone = form.phone.replace(/\D/g, "")

        if (phone.length === 11 && phone.startsWith("1")) {

            phone = phone.slice(1)
        }

        if (!name || !form.email.trim()) {

            setError("Please enter the promoter's name and email address.")

            return
        }

        if (phone && phone.length !== 10) {

            setError("Please enter a valid 10-digit phone number.")

            return
        }

        const [first,...rest] = name.split(/\s+/)
        if (first.length > 50 || rest.join(" ").length > 50) {
            setError("First name and remaining name must each fit 50 characters.")
            return
        }
        if ((!isEditing || form.password) && (form.password.length < 8 || form.password.length > 1024)) {
            setError("Passwords must contain between 8 and 1024 characters.")
            return
        }
        void save({name: name, alias: form.alias.trim(), email: form.email.trim().toLowerCase(), phone: phone,
            ...((!isEditing || form.password) && {password: form.password})})
    }

    return (
        <Modal
            isOpen = {isOpen}
            onClose = {handleClose}
            title = {isEditing ? "Edit Promoter" : "Add Promoter"}
            description = "Manage promoter information and contact details."
        >

            <form
                className = "form-layout"
                onSubmit = {handleSubmit}
                aria-busy = {saving}
            >

                <div className = "form-grid">

                    <FormField
                        label = "Full Name"
                        name = "name"
                        maxLength = {101}
                        value = {form.name}
                        onChange = {handleChange}
                        disabled = {saving}
                        placeholder = "Full name"
                        required
                    />

                    <FormField
                        label = "Promoter Alias"
                        name = "alias"
                        maxLength = {50}
                        value = {form.alias}
                        onChange = {handleChange}
                        disabled = {saving}
                        placeholder = "Optional alias"
                    />

                    <FormField
                        label = "Email Address"
                        name = "email"
                        maxLength = {100}
                        type = "email"
                        value = {form.email}
                        onChange = {handleChange}
                        disabled = {saving}
                        placeholder = "promoter@example.com"
                        required
                    />

                    <FormField
                        label = "Phone Number"
                        name = "phone"
                        type = "tel"
                        value = {form.phone}
                        onChange = {handleChange}
                        disabled = {saving}
                        placeholder = "(403) 555-0123"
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
                        hint={isEditing ? "Leave blank to keep the existing password. Set a password if this profile has no sign-in account." : "At least 8 characters. Creates the promoter sign-in account."}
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

                    <ActionButton type = "submit" loading = {saving}>

                        {isEditing ? "Save Changes" : "Add Promoter"}

                    </ActionButton>

                </div>

            </form>

        </Modal>
    )
}

export default PromoterFormModal