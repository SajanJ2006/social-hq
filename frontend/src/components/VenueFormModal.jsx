import { useRef, useState } from "react";

import Modal from "./Modal";
import FormField from "./FormField";
import ActionButton from "./ActionButton";

const initialForm = {
    venue_name: "",
    address: "",
    capacity: ""
}

function VenueFormModal({
    isOpen,
    onClose,
    onSubmit,
    venue = null
}) {

    const isEditing = venue !== null

    const [form, setForm] = useState(venue ? {venue_name: venue.venue_name ?? "", address: venue.address ?? "", capacity: venue.capacity == null ? "" : String(venue.capacity)} : initialForm
    )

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
            setError(`${failure.message} If the request timed out or failed, reload the directory to check whether it saved before trying again.`)
        } finally {
            inFlight.current = false
            setSaving(false)
        }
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

        const name = form.venue_name.trim()

        const address = form.address.trim()

        const capacity = Number(form.capacity)

        if (!name || !address) {

            setError("Please enter the venue name and address.")

            return
        }

        if (!Number.isInteger(capacity) || capacity <= 0) {

            setError("Please enter a valid venue capacity.")

            return
        }

        void save({venue_name: name, address: address, capacity: capacity})
    }

    return (
        <Modal
            isOpen = {isOpen}
            onClose = {handleClose}
            title = {isEditing ? "Edit Venue" : "Add Venue"}
            description = "Manage venue information and capacity."
        >

            <form
                className = "form-layout"
                onSubmit = {handleSubmit}
                aria-busy = {saving}
            >

                <FormField
                    label = "Venue Name"
                    name = "venue_name"
                    maxLength = {50}
                    value = {form.venue_name}
                    onChange = {handleChange}
                    placeholder = "Enter venue name"
                    disabled = {saving}
                    required
                />

                <FormField
                    label = "Address"
                    name = "address"
                    maxLength = {100}
                    value = {form.address}
                    onChange = {handleChange}
                    placeholder = "Enter venue address"
                    disabled = {saving}
                    required
                />

                <FormField
                    label = "Maximum Capacity"
                    name = "capacity"
                    type = "number"
                    value = {form.capacity}
                    onChange = {handleChange}
                    min = {1}
                    max = {2147483647}
                    step = {1}
                    disabled = {saving}
                    required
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

                    <ActionButton type = "submit" loading={saving}>

                        {isEditing ? "Save Changes" : "Add Venue"}

                    </ActionButton>

                </div>

            </form>

        </Modal>
    )
}

export default VenueFormModal