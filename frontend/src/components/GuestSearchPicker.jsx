import { useEffect, useId, useState } from "react";
import FormField from "./FormField";
import ActionButton from "./ActionButton";

function GuestSearchPicker({ searchGuests, onSelect, onCreate, disabled }) {
    const [query, setQuery] = useState("")
    const [result, setResult] = useState({ state: "idle", guests: [], has_more: false })
    const [retry, setRetry] = useState(0)
    const [highlighted, setHighlighted] = useState(0)
    const [collapsed, setCollapsed] = useState(false)
    const listID = useId()
    const trimmed = query.trim()
    const isPhone = /^[0-9\s()+.-]+$/.test(trimmed)
    let digits = trimmed.replace(/[^0-9]/g, "")
    if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1)
    const ready = isPhone ? digits.length >= 4 && digits.length <= 10 : trimmed.length >= 2
    const expanded = ready && result.state === "success" && result.guests.length > 0 && !collapsed

    useEffect(() => {
        if (!ready) return
        let active = true
        const timeout = setTimeout(() => {
            searchGuests(trimmed).then(data => {
                if (active) setResult({ state: "success", ...data })
            }).catch(error => {
                if (active) setResult({ state: "error", guests: [], has_more: false, message: error.message })
            })
        }, 250)
        return () => { active = false; clearTimeout(timeout) }
    }, [trimmed, ready, retry, searchGuests])

    useEffect(() => {
        if (expanded) document.getElementById(`${listID}-${highlighted}`)?.scrollIntoView?.({ block: "nearest" })
    }, [expanded, highlighted, listID])

    function handleChange(event) {
        setQuery(event.target.value)
        setResult({ state: "loading", guests: [], has_more: false })
        setHighlighted(0)
        setCollapsed(false)
    }

    function handleKeyDown(event) {
        if (event.key === "Escape" && expanded) {
            event.preventDefault()
            event.stopPropagation()
            setCollapsed(true)
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault()
            setCollapsed(false)
            setHighlighted(index => Math.max(0, Math.min(result.guests.length - 1, index + (event.key === "ArrowDown" ? 1 : -1))))
        } else if (event.key === "Enter") {
            event.preventDefault()
            if (expanded) onSelect(result.guests[highlighted])
        }
    }

    return (
        <div className="guest-picker">
            <FormField
                label="Search guests by name or phone"
                name="guest_search"
                type="search"
                value={query}
                onChange={handleChange}
                placeholder="Name or phone number"
                maxLength={120}
                disabled={disabled}
                autoComplete="off"
                autoFocus
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={expanded}
                aria-controls={expanded ? listID : undefined}
                aria-activedescendant={expanded ? `${listID}-${highlighted}` : undefined}
                onFocus={() => setCollapsed(false)}
                onKeyDown={handleKeyDown}
            />
            <div role="status" aria-live="polite" className="form-hint">
                {!ready ? "Type at least 2 name characters or 4 phone digits." :
                    result.state === "loading" ? "Searching the Blackbook…" :
                    result.state === "success" && result.guests.length === 0 ? "No matching guests found in the Blackbook." :
                    result.state === "success" ? `${result.guests.length} matching guest${result.guests.length === 1 ? "" : "s"}. Select a guest to continue.` : ""}
            </div>
            {expanded && (
                <ul id={listID} role="listbox" aria-label="Matching Blackbook guests" className="guest-picker-results">
                    {result.guests.map((guest, index) => (
                        <li key={guest.person_id} role="presentation">
                            <button
                                type="button"
                                role="option"
                                id={`${listID}-${index}`}
                                aria-selected={index === highlighted}
                                className="guest-picker-option"
                                disabled={disabled}
                                onMouseEnter={() => setHighlighted(index)}
                                onClick={() => onSelect(guest)}
                            >
                                <strong>{[guest.fname, guest.lname].filter(Boolean).join(" ") || `Guest #${guest.person_id}`}</strong>
                                <span>{guest.phone || "No phone recorded"}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {ready && result.state === "success" && result.has_more && <p className="form-hint">More guests match. Keep typing to narrow your search.</p>}
            {ready && result.state === "error" && (
                <div>
                    <p className="form-error" role="alert">{result.message}</p>
                    <ActionButton variant="secondary" disabled={disabled} onClick={() => {
                        setResult({ state: "loading", guests: [], has_more: false })
                        setRetry(value => value + 1)
                    }}>Retry search</ActionButton>
                </div>
            )}
            {ready && result.state === "success" && result.guests.length === 0 && (
                <ActionButton variant="secondary" disabled={disabled} onClick={() => onCreate(isPhone && digits.length === 10 ? digits : "")}>
                    Create new guest
                </ActionButton>
            )}
        </div>
    )
}

export default GuestSearchPicker
