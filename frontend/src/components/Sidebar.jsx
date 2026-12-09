import { NavLink } from 'react-router-dom'
import {
    LayoutDashboard,
    CalendarDays,
    ClipboardList,
    Users,
    Megaphone,
    Building2,
    Contact
} from 'lucide-react'

import Brand from './Brand'

const workspaceItems = [
    {name: 'Overview', path: '/', icon: LayoutDashboard},
    {name: 'Events', path: '/events', icon: CalendarDays},
    {name: 'Guestlists', path: '/guestlists', icon: ClipboardList}
]

const managementItems = [
    {name: 'Guests', path: '/guests', icon: Users},
    {name: 'Promoters', path: '/promoters', icon: Megaphone},
    {name: 'Venues', path: '/venues', icon: Building2},
    {name: 'Staff', path: '/staff', icon: Contact}
]

function Sidebar() {
    return (
        <aside className = "sidebar">

            <div className = "sidebar-brand">

                <Brand />

            </div>

            <nav className = "sidebar-navigation">

                <div className = "navigation-section">

                    <p className = "navigation-label">
                        WORKSPACE
                    </p>

                    {workspaceItems.map((item) => (

                        <NavLink
                            key = {item.path}
                            to = {item.path}
                            end = {item.path === '/'}
                            className = "navigation-item"
                        >
                            <item.icon size = {20} />
                            <span> {item.name} </span>
                        </NavLink>
                    ))}

                </div>

                <div className = "navigation-section">

                    <p className = "navigation-label">
                        MANAGEMENT
                    </p>

                    {managementItems.map((item) => (
                        
                        <NavLink
                            key = {item.path}
                            to = {item.path}
                            end = {item.path === '/'}
                            className = "navigation-item"
                        >
                            <item.icon size = {20} />
                            <span> {item.name} </span>
                        </NavLink>
                    ))}

                </div>

            </nav>

            <div className = "sidebar-footer">
                <p>Nightlife, Under Control.</p>
            </div>

        </aside>
    )
}

export default Sidebar