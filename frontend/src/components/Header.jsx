import {ChevronRight, Bell, UserRound, LogOut, Menu } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from '../context/AuthContext';
import { ROLES } from '../config/permissions';

const breadcrumbItems = {
    '/': { section: 'Workspace', page: 'Overview'},
    '/events': { section: 'Workspace', page: 'Events'},
    '/guestlists': { section: 'Workspace', page: 'Guestlists'},
    '/guests': { section: 'Management', page: 'Guests'},
    '/promoters': { section: 'Management', page: 'Promoters'},
    '/venues': { section: 'Management', page: 'Venues'},
    '/staff': { section: 'Management', page: 'Staff'},
    '/check-in': { section: 'Workspace', page: 'Check-in'},
    '/unauthorized': { section: 'Workspace', page: 'Access Denied'}
}

const roleProfiles = {
    [ROLES.MANAGER]: {label: 'Manager', className: 'role-manager'},
    [ROLES.PROMOTER]: {label: 'Promoter', className: 'role-promoter'},
    [ROLES.DOOR_STAFF]: {label: 'Door Staff', className: 'role-door-staff'},
}

function Header({ onMenuClick, isMenuOpen }) {

    const location = useLocation();

    const breadcrumb = (breadcrumbItems[location.pathname] || { section: 'Workspace', page: 'Unknown'})

    const { user, logout } = useAuth()

    const navigate = useNavigate()

    const roleProfile = roleProfiles[user?.role] || {label: 'Unknown Role', className: 'role-unknown'}

    function handleLogout() {
        logout()
        navigate('/login', { replace: true })
    }

    return (
        <header className = "header">
            <div className = "mobile-header">
            <button 
                className = "mobile-menu-button"
                type = "button"
                onClick = {onMenuClick}
                aria-label = "Open Navigation"
                aria-expanded = {isMenuOpen}
                aria-controls = "application-sidebar"
            >
                <Menu size = {24} />
            </button>

            <span className = "mobile-brand">
                SOCIAL <span>HQ</span>
            </span>
        
        </div>
        
        <div className = "header-breadcrumbs">

            <span className = "breadcrumb-section">
                {breadcrumb.section}
            </span>

            <ChevronRight size = {16} />
    
            <span className = "breadcrumb-current">                    
                {breadcrumb.page}
            </span>

        </div>

            <div className = "header-actions">

                <button
                    className = "header-button"
                    type = "button"
                    aria-label = "Notifications"
                >
                    <Bell size = {20} />
                </button>

                <div className = "header-separator"></div>

                <div className = {`header-profile ${roleProfile.className}`}>

                    <div className = "profile-avatar">
                        <UserRound size = {22} />
                    </div>

                    <div className = "profile-information">

                        <span className = "profile-name">
                            {user?.name}
                        </span>

                        <span className = "profile-role">
                            {roleProfile.label}
                        </span>
                    </div>

                </div>

                <button
                    className = "logout-button"
                    type = "button"
                    onClick = {handleLogout}
                    aria-label = "Sign Out"
                    title = "Sign Out"
                >
                    <LogOut size = {18} />
                </button>

            </div>

        </header>
    )
}

export default Header