import { useRef, useState } from "react";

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

    const [form, setForm] = useState(table ? { table_no: String(table.table_no), section: table.section == null ? "" : String(table.section), seats: table.seats == null ? "" : String(table.seats)} : initialForm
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

        const tableNumber = Number(form.table_no)

        const section = Number(form.section)

        const seats = Number(form.seats)

        const values = [tableNumber, section, seats]

        if (values.some(value => !Number.isInteger(value) || value <= 0)) {

            setError("Please enter valid positive whole numbers.")

            return
        }

        void save({venue_id: venue.venue_id, table_no: tableNumber, section: section, seats: seats})
    }

    return (
        <Modal
            isOpen = {isOpen}
            onClose = {handleClose}
            title = {isEditing ? "Edit Table" : "Add Table"}
            description = {`Manage VIP tables at ${venue.venue_name}.`}
            size = "small"
        >

            <form
                className = "form-layout"
                onSubmit = {handleSubmit}
                aria-busy = {saving}
            >

                <FormField
                    label = "Table Number"
                    name = "table_no"
                    type = "number"
                    value = {form.table_no}
                    onChange = {handleChange}
                    min = {1}
                    step = {1}
                    max = {2147483647}
                    disabled = {isEditing || saving}
                    required
                />

                <FormField
                    label = "Section"
                    name = "section"
                    type = "number"
                    value = {form.section}
                    onChange = {handleChange}
                    min = {1}
                    max = {2147483647}
                    step = {1}
                    disabled = {saving}
                    required
                />

                <FormField
                    label = "Seating Capacity"
                    name = "seats"
                    type = "number"
                    value = {form.seats}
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

                        {isEditing ? "Save Changes" : "Add Table"}

                    </ActionButton>

                </div>

            </form>

        </Modal>
    )
}

export default VenueTableFormModal