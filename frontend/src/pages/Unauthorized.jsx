import { ShieldAlert, ArrowLeft } from "lucide-react"
import { Link } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { ROLES } from '../config/permissions'

function Unauthorized() {

    const { user } = useAuth()

    const homePath = user?.role === ROLES.DOOR_STAFF
        ? '/check-in'
        : '/'

        return (
            <div className = "unauthorized-page">

                <div className = "unauthorized-icon">
                    <ShieldAlert size = {40} />
                </div>

                <p className = "unauthorized-code">
                    403 - FORBIDDEN
                </p>

                <h1>ACCESS DENIED</h1>

                <p className = "unauthorized-description">
                    You do not have the required permissions
                    to access this part of SOCIAL HQ
                </p>

                <Link to = {homePath} className = "unauthorized-button">
                    <ArrowLeft size = {18} />
                    Return to workspace
                </Link>
            </div>
        )
}

export default Unauthorized