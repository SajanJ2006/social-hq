import { useState } from "react";
import { DataContext } from "./DataContext";

import { mockEvents } from "../data/mockEvents";
import { mockGuestlists, mockGuestOptions, mockPromoterOptions } from "../data/mockGuestlists";

import { mockVenues, mockVenueTables } from "../data/mockVenues.js";

function DataProvider({ children }) {

    const [events, setEvents] = useState(mockEvents)

    const [guestlists, setGuestLists] = useState(mockGuestlists)

    const [guests, setGuests] = useState(mockGuestOptions)

    const [promoters, setPromoters] = useState(mockPromoterOptions)

    const [venues, setVenues] = useState(mockVenues)

    const [venueTables, setVenueTables] = useState(mockVenueTables)

    return (
        <DataContext.Provider value = {{
            events,
            setEvents,
            guestlists,
            setGuestLists,
            guests,
            setGuests,
            promoters,
            setPromoters,
            venues,
            setVenues,
            venueTables,
            setVenueTables
        }}
        >
            {children}

        </DataContext.Provider>
    )
}

export default DataProvider