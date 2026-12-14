import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function RoleRoute({ allowedRoles }) {
    const { user, isAuthenticated } = useAuth()

    if (!isAuthenticated) {
        return <Navigate to = "/login" replace />
    }

    if (!user.roles.some(role => allowedRoles.includes(role))) {
        return <Navigate to = "/unauthorized" replace />
    }

    return <Outlet />
}

export default RoleRoute