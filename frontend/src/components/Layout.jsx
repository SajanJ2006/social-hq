import { Outlet } from 'react-router-dom'
import { useState } from 'react'
import Sidebar from'./Sidebar'
import Header from'./Header'

function Layout () {

    const [sidebarOpen, setSidebarOpen] = useState(false)

    function openSidebar() {
        setSidebarOpen(true)
    }

    function closeSidebar() {
        setSidebarOpen(false)
    }

    return (
        <div className = "app-layout">

            {sidebarOpen && (
                <button 
                
                className = 'sidebar-overlay'
                type = "button"
                onClick = {closeSidebar}
                aria-label = 'Close Navigation'
                
                />
            )}

            <Sidebar 
                isOpen = {sidebarOpen}
                onClose = {closeSidebar}
            />

            <div className = "main-layout">

                <Header 
                    onMenuClick = {openSidebar}
                    isMenuOpen = {sidebarOpen}
                />

                <main className = "main-content">
                    <Outlet />
                </main>

            </div>

        </div>
    )
}

export default Layout