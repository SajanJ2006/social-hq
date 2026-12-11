import { useState } from 'react'
import { Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react'
import Brand from '../components/Brand'

import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function Login () {

    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [error, setError] = useState('')
    const { login } = useAuth()
    const navigate = useNavigate()

    function handleSubmit(event) {

        event.preventDefault()

        setError('')

        const success = login(email, password)
        

        if (success) {

            navigate('/', { replace: true })

        } else {

            setError('ERROR INVALID LOGIN CREDENTIALS')
        }
    }

    return (
        <div className = "login-page">

            <div className = "login-brand">

                <Brand />

                <p className = "brand-Tagline">
                    Nightlife, Under Control.
                </p>

            </div>

            <div className = "login-card">

                <div className = "login-heading">
                    <h2> Welcome Back,</h2>
                    <p>Sign in to your SOCIAL HQ account.</p>
                </div>

                <form className = "login-form" onSubmit={handleSubmit}>

                    <div className = "form-group">

                        <label htmlFor = "email">
                            Email Address
                        </label>

                        <div className = "login-input">

                            <Mail size = {18} />

                            <input 
                                id = "email"
                                type = "email"
                                placeholder = 'Enter your email'
                                value = {email}
                                onChange = {(event) => setEmail(event.target.value)}
                                autoComplete = 'username'
                                required
                            />
                        </div>
                    </div>

                    <div className = "form-group">

                        <label htmlFor = "password">
                            Password
                        </label>

                        <div className = "login-input">

                            <Lock size = {18} />

                            <input 
                                id = "password"
                                type = {showPassword ? 'text' : 'password'}
                                placeholder = 'Enter your password'
                                value = {password}
                                onChange = {(event) => setPassword(event.target.value)}
                                autoComplete = 'current-password'
                                required
                            />

                            <button 
                                type = "button"
                                className = "password-toggle"
                                onClick = {() => setShowPassword(!showPassword)}
                                aria-label = {showPassword ? 'Hide Password' : 'Show Password'}
                            >
                                {showPassword ? <EyeOff size = {18} /> : <Eye size = {18} /> }

                            </button>

                        </div>

                    </div>
                    {error && (
                        <p className = "login-error" role = "alert">
                            {error}
                        </p>
                    )}
                    <button type = "submit" className = "login-button">
                        Sign In 
                        <ArrowRight size = {18} />
                    </button>
                </form>
            </div>

            <footer className = "login-footer">
                © 2026 SOCIAL HQ · Stay Social
            </footer>
        </div>
    )
}

export default Login