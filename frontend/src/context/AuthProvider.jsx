import { useState } from "react";
import { AuthContext } from "./AuthContext";
import demoUsers from "../data/demoUsers";

function AuthProvider({ children }) {

    const [user, setUser] = useState(null)

    function login(email, password) {

        const matchedUser = demoUsers.find(
            (account) =>
                account.email === email.trim().toLowerCase() && account.password === password
        )

        if (!matchedUser) {
            return false
        }

        const authenticatedUser = {
            id: matchedUser.id,
            name: matchedUser.name,
            email: matchedUser.email,
            role: matchedUser.role,
            promoterID: matchedUser.promoterID
        }

        setUser(authenticatedUser)
        
        return true
    }

    function logout() {
        setUser(null)
    }

    const isAuthenticated = user !== null

    return (
        <AuthContext.Provider value = {{
            user,
            login,
            logout,
            isAuthenticated

        }}>

            {children}

        </AuthContext.Provider>
    )
}

export default AuthProvider