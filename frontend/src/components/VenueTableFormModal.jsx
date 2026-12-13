import { useState } from "react";

import Modal from "./Modal";
import FormField from "./FormField";
import ActionButton from "./ActionButton";

const initialForm = {
    table_no: "",
    section: "",
    seats: ""
}

function VenueTableFormModal({isOpen, onClose, onSubmit, venue, table = null}) {

    const isEditing = table !== null

    const [form, setForm] = useState(table ? { table_no: String(table.table_no), section: String(table.section), seats: String(table.seats)} : initialForm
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

        const tableNumber = Number(form.table_no)

        const section = Number(form.section)

        const seats = Number(form.seats)

        const values = [tableNumber, section, seats]

        if (values.some(value => !Number.isInteger(value) || value <= 0)) {

            alert("Please enter valid positive whole numbers.")

            return
        }

        onSubmit({venue_id: venue.venue_id, table_no: tableNumber, section: section, seats: seats})
    }

    return (
        <Modal
            isOpen = {isOpen}
            onClose = {onClose}
            title = {isEditing ? "Edit Table" : "Add Table"}
            description = {`Manage VIP tables at ${venue.venue_name}.`}
            size = "small"
        >

            <form
                className = "form-layout"
                onSubmit = {handleSubmit}
            >

                <FormField
                    label = "Table Number"
                    name = "table_no"
                    type = "number"
                    value = {form.table_no}
                    onChange = {handleChange}
                    min = {1}
                    step = {1}
                    disabled = {isEditing}
                    required
                />

                <FormField
                    label = "Section"
                    name = "section"
                    type = "number"
                    value = {form.section}
                    onChange = {handleChange}
                    min = {1}
                    step = {1}
                    required
                />

                <FormField
                    label = "Seating Capacity"
                    name = "seats"
                    type = "number"
                    value = {form.seats}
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

                        {isEditing ? "Save Changes" : "Add Table"}

                    </ActionButton>

                </div>

            </form>

        </Modal>
    )
}

export default VenueTableFormModal