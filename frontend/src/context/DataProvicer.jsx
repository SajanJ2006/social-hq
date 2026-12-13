import { useState } from "react";
import { DataContext } from "./DataContext";

import { mockEvents } from "../data/mockEvents";

import {
    mockGuestlists,
    mockGuestOptions,
    mockPromoterOptions
} from "../data/mockGuestlists";

function DataProvider({ children }) {

    const [events, setEvents] = useState(mockEvents)

    const [guestlists, setGuestLists] = useState(mockGuestlists)

    const [guests, setGuests] = useState(mockGuestOptions)

    const [promoters, setPromoters] = useState(mockPromoterOptions)

    return (
        <DataContext.Provider value = {{
            events,
            setEvents,
            guestlists,
            setGuestLists,
            guests,
            setGuests,
            promoters,
            setPromoters
        }}>

            {children}

        </DataContext.Provider>
    )
}

export default DataProvider