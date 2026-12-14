import { useRef, useState } from "react";
import Modal from "./Modal";
import FormField from "./FormField";
import ActionButton from "./ActionButton";
import GuestSearchPicker from "./GuestSearchPicker";

const initialForm = {
    fname: "",
    lname: "",
    phone: "",
    email: "",
    birthday: "",
    notes: "",
    event_id: "",
    promoter_id: "",
    status: "registered"
}

function GuestlistFormModal({ isOpen, onClose, onSubmit, entry = null, assignedPromoterID = null, events = [], promoters = [], searchGuests }) {

    const [saving, setSaving] = useState(false)
    const [error, setError] = useState("")
    const inFlight = useRef(false)

    const [selectedGuest, setSelectedGuest] = useState(null)
    const [creatingGuest, setCreatingGuest] = useState(false)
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

        if (!isEditing && !creatingGuest && !selectedGuest) {
            setError("Search for and select a guest, or create a new guest.")
            return
        }
        const fname = selectedGuest ? selectedGuest.fname || "" : form.fname.trim()
        const lname = selectedGuest ? selectedGuest.lname || "" : form.lname.trim()

        let phone = (selectedGuest ? selectedGuest.phone || "" : form.phone).replace(/\D/g, "")

        if (phone.length === 11 && phone.startsWith("1")) {
            phone = phone.slice(1)
        }

        if (!selectedGuest && (!fname || !lname)) {
            setError("Please enter the guest's full name.")
            return
        }

        if (!selectedGuest && phone.length !== 10) {
            setError("Please enter a valid 10-digit phone number.")
            return
        }

        const selectedEvent = events.find(
            event => event.Event_id === Number(form.event_id)
        )

        const selectedPromoterID = isPromoterLocked ? Number(assignedPromoterID) : Number(form.promoter_id)

        const selectedPromoter = promoters.find(promoter => promoter.promoter_id === selectedPromoterID)

        if (!selectedEvent || !selectedPromoter) {
            setError("Select an event and a promoter.")
            return
        }

        inFlight.current = true
        setSaving(true)
        setError("")
        try {
            await onSubmit({
                ...(selectedGuest && { person_id: selectedGuest.person_id }),
                email: form.email,
                birthday: form.birthday,
                notes: form.notes,
                fname: fname,
                lname: lname,
                phone: phone,
                guest_name: `${fname} ${lname}`,
                event_id: selectedEvent.Event_id,
                event_name: selectedEvent.Event_name,
                promoter_id: selectedPromoter.promoter_id,
                promoter_name: selectedPromoter.name,
                status: form.status
            })
        } catch (failure) {
            setError(failure.message + ((!failure.status || failure.status >= 500)
                ? " Reload the guestlist before retrying if the request may have reached the server."
                : ""))
        } finally {
            inFlight.current = false
            setSaving(false)
        }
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
                aria-busy={saving}
            >

                {!isEditing && !selectedGuest && !creatingGuest && (
                    <GuestSearchPicker
                        searchGuests={searchGuests}
                        disabled={saving}
                        onSelect={guest => { setSelectedGuest(guest); setError("") }}
                        onCreate={phone => {
                            setCreatingGuest(true)
                            setForm(previous => ({ ...previous, phone: phone || previous.phone }))
                            setError("")
                        }}
                    />
                )}

                {!isEditing && selectedGuest && (
                    <div className="guest-picker-selection">
                        <div><strong>{[selectedGuest.fname, selectedGuest.lname].filter(Boolean).join(" ") || `Guest #${selectedGuest.person_id}`}</strong>
                        <p className="form-hint">{selectedGuest.phone || "No phone recorded"}</p></div>
                        <ActionButton variant="secondary" disabled={saving} onClick={() => { setSelectedGuest(null); setError("") }}>Change guest</ActionButton>
                    </div>
                )}

                {creatingGuest && (
                    <div className="guest-picker-selection">
                        <strong>New guest</strong>
                        <ActionButton variant="secondary" disabled={saving} onClick={() => { setCreatingGuest(false); setError("") }}>Back to search</ActionButton>
                    </div>
                )}

                {(isEditing || creatingGuest) && <>
                <div className="form-grid">

                    <FormField
                        label="First Name"
                        name="fname"
                        maxLength={50}
                        type="text"
                        value={form.fname}
                        onChange={handleChange}
                        placeholder="First name"
                        disabled={isEditing || saving}
                        required
                    />

                    <FormField
                        label="Last Name"
                        name="lname"
                        maxLength={50}
                        type="text"
                        value={form.lname}
                        onChange={handleChange}
                        placeholder="Last name"
                        disabled={isEditing || saving}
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
                    disabled={isEditing || saving}
                    required
                />

                {creatingGuest && <>
                    <div className="form-grid">
                        <FormField label="Email Address" name="email" type="email" maxLength={100}
                            value={form.email} onChange={handleChange} placeholder="guest@example.com" disabled={saving} />
                        <FormField label="Birthday" name="birthday" type="date" max={new Date().toLocaleDateString("en-CA")}
                            value={form.birthday} onChange={handleChange} disabled={saving} />
                    </div>
                    <FormField label="Guest Notes" name="notes" type="textarea" maxLength={500}
                        value={form.notes} onChange={handleChange} placeholder="Preferences, VIP information or additional details..." disabled={saving} />
                </>}
                </>}

                <FormField
                    label="Event"
                    name="event_id"
                    type="select"
                    value={form.event_id}
                    onChange={handleChange}
                    placeholder="Select an event"
                    options={events.map(event => ({
                        value: event.Event_id,
                        label: event.Event_name || `Event #${event.Event_id}`
                    }))}
                    disabled={saving || isEditing && entry.arrived}
                    required
                />

                <FormField
                    label="Promoter"
                    name="promoter_id"
                    type="select"
                    value={form.promoter_id}
                    onChange={handleChange}
                    placeholder="Select a promoter"

                    options={promoters.map(promoter => ({
                        value: promoter.promoter_id,
                        label: promoter.name
                    }))}
                    required={true}
                    disabled={isPromoterLocked || saving}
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
                        disabled={saving}
                        required
                    />
                )}

                {error && <p className="form-error" role="alert">{error}</p>}

                <div className="form-actions">

                    <ActionButton
                        variant="secondary"
                        onClick={handleClose}
                        disabled={saving}
                    >
                        Cancel
                    </ActionButton>

                    <ActionButton type="submit" loading={saving} disabled={!isEditing && !selectedGuest && !creatingGuest}>
                        {isEditing ? "Save Changes" : creatingGuest ? "Create and add to guestlist" : "Add Guest"}
                    </ActionButton>

                </div>

            </form>
        </Modal>
    )
}


export default GuestlistFormModal