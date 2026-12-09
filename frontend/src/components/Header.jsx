import {ChevronRight, Bell, CircleUserRound} from 'lucide-react'

function Header() {
    return (
        <header className = "header">
            
            <div className = "header-breadcrumbs">

                <span className = "breadcrumb-section">
                    Workspace
                </span>

                <ChevronRight size = {16} />

                <span className = "breadcrumb-current">
                    Overview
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