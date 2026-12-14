import { useState } from "react";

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

    const [form, setForm] = useState(venue ? {venue_name: venue.venue_name, address: venue.address, capacity: String(venue.capacity)} : initialForm
    )

    function handleChange(event) {

        const { name, value } = event.target

        setForm(previous => ({
            ...previous,
            [name]: value
        }))
    }

    function handleSubmit(event) {

        event.preventDefault()

        const name = form.venue_name.trim()

        const address = form.address.trim()

        const capacity = Number(form.capacity)

        if (!name || !address) {

            alert("Please enter the venue name and address.")

            return
        }

        if (!Number.isInteger(capacity) || capacity <= 0) {

            alert("Please enter a valid venue capacity.")

            return
        }

        onSubmit({venue_name: name, address: address, capacity: capacity})
    }

    return (
        <Modal
            isOpen = {isOpen}
            onClose = {onClose}
            title = {isEditing ? "Edit Venue" : "Add Venue"}
            description = "Manage venue information and capacity."
        >

            <form
                className = "form-layout"
                onSubmit = {handleSubmit}
            >

                <FormField
                    label = "Venue Name"
                    name = "venue_name"
                    value = {form.venue_name}
                    onChange = {handleChange}
                    placeholder = "Enter venue name"
                    required
                />

                <FormField
                    label = "Address"
                    name = "address"
                    value = {form.address}
                    onChange = {handleChange}
                    placeholder = "Enter venue address"
                    required
                />

                <FormField
                    label = "Maximum Capacity"
                    name = "capacity"
                    type = "number"
                    value = {form.capacity}
                    onChange = {handleChange}
                    min = {1}
                    step = {1}
                    required
                />

                <div className = "form-actions">

                    <ActionButton
                        variant = "secondary"
                        onClick = {onClose}
                    >
                        Cancel
                    </ActionButton>

                    <ActionButton type = "submit">

                        {isEditing ? "Save Changes" : "Add Venue"}

                    </ActionButton>

                </div>

            </form>

        </Modal>
    )
}

export default VenueFormModal