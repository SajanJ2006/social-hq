import { useRef, useState } from 'react';
import { AuthContext } from './AuthContext';
import { signIn } from '../api/auth';
import { apiRequest } from '../api/client';

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const token = useRef(null);
  const attempt = useRef(0);

  async function login(email, password) {
    const currentAttempt = ++attempt.current;
    const session = await signIn(email, password);
    if (attempt.current !== currentAttempt) return null;
    token.current = session.token;
    setUser(session.user);
    return session.user;
  }

  function logout() {
    attempt.current += 1;
    token.current = null;
    setUser(null);
  }

  // Future protected API operations can use this helper without reading tokens.
  async function request(path, options = {}) {
    const currentToken = token.current;
    try {
      return await apiRequest(path, { ...options, token: currentToken });
    } catch (error) {
      if (error.status === 401 && token.current === currentToken) logout();
      throw error;
    }
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, request, isAuthenticated: user !== null }}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthProvider;
