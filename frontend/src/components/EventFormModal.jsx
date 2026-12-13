import { useState } from "react";
import { useData } from "../context/DataContext";
import { Plus, Save } from "lucide-react";
import Modal from "./Modal";
import FormField from "./FormField";
import ActionButton from "./ActionButton";

const initialForm = {
    name: "",
    venue: "",
    genre: "",
    date: "",
    time: "",
    capacity: "",
    status: "scheduled"
}

const genreOptions = [
    { value: "Hip-Hop / R&B", label: "Hip-Hop / R&B" },
    { value: "Hip-Hop", label: "Hip-Hop" },
    { value: "House / EDM", label: "House / EDM" },
    { value: "Open Format", label: "Open Format" },
    { value: "Latin", label: "Latin" },
    { value: "Throwback", label: "Throwback" },
    { value: "Other", label: "Other" }
]

const statusOptions = [
    { value: "scheduled", label: "Scheduled" },
    { value: "active", label: "Active" }
]

const editStatusOptions = [
    ...statusOptions,
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" }
]

function EventFormModal({ isOpen, onClose, onSubmit, event = null }) {

    const [form, setForm] = useState(event ? {...event} : initialForm)

    const { venues } = useData()

    const isEditing = Boolean(event)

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
        
        const eventData = {
            ...form,
            name: form.name.trim(),
            capacity: Number(form.capacity)
        }

        if (!eventData.name) return

        if (!Number.isInteger(eventData.capacity) || eventData.capacity < 1) return

        onSubmit(eventData)
        handleClose()

    }

    return (

        <Modal
            isOpen = {isOpen}
            onClose = {handleClose}
            title = {isEditing ? "Edit Event" : "Create Event"}
            description = {
                isEditing
                    ? "Update your existing event information."
                    : "Schedule a new event for your venue"
            }
            size = "medium"
        >
            <form
                className = "form-layout"
                onSubmit = {handleSubmit}
                >

                <FormField
                    label = "Event Name"
                    name = "name"
                    value = {form.name}
                    onChange = {handleChange}
                    placeholder = "e.g. Friday Night Social"
                    required
                />

                <div className="form-grid">

                    <FormField
                        label = "Venue"
                        name = "venue"
                        type = "select"
                        value = {form.venue}
                        onChange = {handleChange}
                        options = {venues.map(venue => ({
                            value: venue.venue_name,
                            label: venue.venue_name
                        }))}
                        placeholder = "Select a venue"
                        required
                    />

                    <FormField
                        label = "Genre"
                        name = "genre"
                        type = "select"
                        value = {form.genre}
                        onChange = {handleChange}
                        options = {genreOptions}
                        placeholder = "Select a genre"
                        required
                    />

                    <FormField
                        label = "Event Date"
                        name = "date"
                        type = "date"
                        value = {form.date}
                        onChange = {handleChange}
                        required
                    />

                    <FormField
                        label = "Start Time"
                        name = "time"
                        type = "time"
                        value = {form.time}
                        onChange = {handleChange}
                        required
                    />

                    <FormField
                        label = "Capacity"
                        name = "capacity"
                        type = "number"
                        value = {form.capacity}
                        onChange = {handleChange}
                        placeholder = "e.g. 500"
                        min = {1}
                        step = {1}
                        required
                    />

                    <FormField
                        label = "Status"
                        name = "status"
                        type = "select"
                        value = {form.status}
                        onChange = {handleChange}
                        options = {isEditing ? editStatusOptions : statusOptions}
                        required
                    />

                </div>

                <div className="form-actions">

                    <ActionButton
                        variant = "secondary"
                        onClick = {handleClose}
                    >
                        Cancel
                    </ActionButton>

                    <ActionButton
                        type = "submit"
                        icon = {isEditing ? Save : Plus}
                    >
                        {isEditing ? "Save Changes" : "Create Event"}
                    </ActionButton>

                </div>

            </form>
            
        </Modal>
    )
}

export default EventFormModal