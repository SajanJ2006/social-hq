import { NavLink } from 'react-router-dom'
import { LayoutDashboard, CalendarDays, ClipboardList, Users, Megaphone, Building2, Contact, ScanLine, X } from 'lucide-react'

import Brand from './Brand'
import { useAuth } from '../context/AuthContext'
import { PERMISSIONS } from '../config/permissions'

const workspaceItems = [
    {name: 'Overview', path: '/', icon: LayoutDashboard, allowedRoles: PERMISSIONS.OVERVIEW},
    {name: 'Events', path: '/events', icon: CalendarDays, allowedRoles: PERMISSIONS.EVENTS},
    {name: 'Guestlists', path: '/guestlists', icon: ClipboardList, allowedRoles: PERMISSIONS.GUESTLISTS},
    {name: 'Check-in', path: '/check-in', icon: ScanLine, allowedRoles: PERMISSIONS.CHECK_IN}
]

const managementItems = [
    {name: 'Blackbook', path: '/guests', icon: Users, allowedRoles: PERMISSIONS.GUESTS},
    {name: 'Promoters', path: '/promoters', icon: Megaphone, allowedRoles: PERMISSIONS.PROMOTERS},
    {name: 'Venues', path: '/venues', icon: Building2, allowedRoles: PERMISSIONS.VENUES},
    {name: 'Staff', path: '/staff', icon: Contact, allowedRoles: PERMISSIONS.STAFF}
]

function Sidebar({ isOpen, onClose }) {

    const { user } = useAuth()

    const visibleWorkspaceItems = workspaceItems.filter((item) => user?.roles.some(role => item.allowedRoles.includes(role)))

    const visibleManagementItems = managementItems.filter((item) => user?.roles.some(role => item.allowedRoles.includes(role)))

    return (
        <aside 
            id = "application-sidebar"
            className = {`sidebar ${isOpen ? 'sidebar-open' : ''}`}
        >

            <div className = "sidebar-brand">

                <button
                    className = "sidebar-close-button"
                    type = "button"
                    onClick = {onClose}
                    aria-label = 'Close Navigation'
                >
                    <X size = {22} />
                </button>

                <Brand />

            </div>

            <nav className = "sidebar-navigation">

                {visibleWorkspaceItems.length > 0 && (

                    <div className = "navigation-section">

                    <p className = "navigation-label">
                        WORKSPACE
                    </p>

                    {visibleWorkspaceItems.map((item) => (

                        <NavLink
                            key = {item.path}
                            to = {item.path}
                            end = {item.path === '/'}
                            className = "navigation-item"
                            onClick = {onClose}
                        >
                            <item.icon size = {20} />
                        
                            <span> {item.name} </span>
                        
                        </NavLink>
                    
                    ))}

                </div>

                )}

                {visibleManagementItems.length > 0 && (
                    <div className = "navigation-section">

                    <p className = "navigation-label">
                        MANAGEMENT
                    </p>

                    {visibleManagementItems.map((item) => (
                        
                        <NavLink
                            key = {item.path}
                            to = {item.path}
                            end = {item.path === '/'}
                            className = "navigation-item"
                            onClick = {onClose}

                        >
                            <item.icon size = {20} />
                        
                            <span> {item.name} </span>
                        
                        </NavLink>

                    ))}

                </div>

                )}

            </nav>

            <div className = "sidebar-footer">
                <p>Nightlife, Under Control.</p>
            </div>

        </aside>
    )
}

export default Sidebar