import { useState } from "react";
import Modal from "./Modal";
import FormField from "./FormField";
import ActionButton from "./ActionButton";
import { mockEvents } from "../data/mockEvents";
import { mockPromoterOptions } from "../data/mockGuestlists";

const initialForm = {
    fname: "",
    lname: "",
    phone: "",
    event_id: "",
    promoter_id: "",
    status: "registered"
}

function GuestlistFormModal({ isOpen, onClose, onSubmit, entry = null, assignedPromoterID = null }) {

    const isEditing = entry != null

    const isPromoterLocked = assignedPromoterID !== null

    const [form, setForm] = useState(entry ? {
        fname: entry.fname || "",
        lname: entry.lname || "",
        phone: entry.phone || "",
        event_id: String(entry.event_id),
        promoter_id: String(entry.promoter_id),
        status: entry.status
    } : { ...initialForm, promoter_id: isPromoterLocked ? String(assignedPromoterID) : "" })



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

        const selectedEvent = mockEvents.find(
            event => event.id === Number(form.event_id)
        )

        const selectedPromoterID = isPromoterLocked ? Number(assignedPromoterID) : Number(form.promoter_id)

        const selectedPromoter = mockPromoterOptions.find(promoter => promoter.promoter_id === selectedPromoterID)

        if (!selectedEvent || !selectedPromoter) return

        onSubmit({
            fname: fname,
            lname: lname,
            phone: phone,
            guest_name: `${fname} ${lname}`,
            event_id: selectedEvent.id,
            event_name: selectedEvent.name,
            promoter_id: selectedPromoter.promoter_id,
            promoter_name: selectedPromoter.name,
            status: form.status
        })
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            title={isEditing ? "Edit Guestlist Entry" : "Add Guest"}
            description="Manage guest registrations for an event."
        >
            <form
                className="form-layout"
                onSubmit={handleSubmit}
            >

                <div className="form-grid">

                    <FormField
                        label="First Name"
                        name="fname"
                        type="text"
                        value={form.fname}
                        onChange={handleChange}
                        placeholder="First name"
                        disabled={isEditing}
                        required
                    />

                    <FormField
                        label="Last Name"
                        name="lname"
                        type="text"
                        value={form.lname}
                        onChange={handleChange}
                        placeholder="Last name"
                        disabled={isEditing}
                        required
                    />

                </div>

                <FormField
                    label="Phone Number"
                    name="phone"
                    type="tel"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="(403) 555-0123"
                    disabled={isEditing}
                    required
                />

                <FormField
                    label="Event"
                    name="event_id"
                    type="select"
                    value={form.event_id}
                    onChange={handleChange}
                    placeholder="Select an event"
                    options={mockEvents.map(event => ({
                        value: event.id,
                        label: event.name
                    }))}
                    disabled={isEditing && entry.arrived}
                    required
                />

                <FormField
                    label="Promoter"
                    name="promoter_id"
                    type="select"
                    value={form.promoter_id}
                    onChange={handleChange}
                    placeholder="Select a promoter"

                    options={mockPromoterOptions.map(promoter => ({
                        value: promoter.promoter_id,
                        label: promoter.name
                    }))}
                    required={true}
                    disabled={isPromoterLocked}
                />

                {isEditing && (
                    <FormField
                        label="Status"
                        name="status"
                        type="select"
                        value={form.status}
                        onChange={handleChange}
                        options={[
                            { value: "registered", label: "Registered" },
                            { value: "cancelled", label: "Cancelled" }
                        ]}
                        disabled={isEditing && entry.arrived}
                        required
                    />
                )}

                <div className="form-actions">

                    <ActionButton
                        variant="secondary"
                        onClick={handleClose}
                    >
                        Cancel
                    </ActionButton>

                    <ActionButton type="submit">
                        {isEditing ? "Save Changes" : "Add Guest"}
                    </ActionButton>

                </div>

            </form>
        </Modal>
    )
}


export default GuestlistFormModal