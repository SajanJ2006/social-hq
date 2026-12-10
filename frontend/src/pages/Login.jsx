import { useState } from 'react'
import { Mail, Eye, EyeOff, ArrowRight } from 'lucide-react'
import Brand from '../components/Brand'

function Login () {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)

    function handleSubmit(event) {
        event.preventDefault()
    }

    return (
        <div className = "login-page">

            <div className = "login-brand">

                <Brand />

                <p classname = "brand-Tagline">
                    Nightlife, Under Control.
                </p>

            </div>

            <div classname = "login-card">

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

                            <Mail size = {18} />

                            <input 
                                id = "password"
                                type = {showPassword ? 'text' : 'password'}
                                placeholder = 'Enter your password'
                                value = {password}
                                onChange = {(event) => setPassword(event.target.value)}
                                autoComplete = 'current password'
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

                    <button type = "submit" classname = "login-button">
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