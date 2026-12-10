import {ChevronRight, Bell, CircleUserRound} from 'lucide-react'
import { useLocation } from 'react-router-dom'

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

function Header() {
    
    const location = useLocation();
    const breadcrumb = (breadcrumbItems[location.pathname] || { section: 'Workspace', page: 'Unknown'})
    return (
        <header className = "header">
            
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

                <div className = "header-seperator"> </div>

                <div className = "header-profile">

                    <CircleUserRound size = {28} />

                    <div className = "profile-information">

                        <span className = "profile-name">
                            Admin
                        </span>

                        <span className = "profile-name">
                            Administrator 
                        </span>
                    </div>

                </div>

            </div>

        </header>
    )
}

export default Header