import { useCallback, useRef, useState } from 'react';
import { AuthContext } from './AuthContext';
import { signIn } from '../api/auth';
import { apiRequest } from '../api/client';

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const token = useRef(null);
  const attempt = useRef(0);

  const login = useCallback(async (email, password) => {
    const currentAttempt = ++attempt.current;
    const session = await signIn(email, password);
    if (attempt.current !== currentAttempt) return null;
    token.current = session.token;
    setUser(session.user);
    return session.user;
  }, []);

  const logout = useCallback(() => {
    attempt.current += 1;
    token.current = null;
    setUser(null);
  }, []);

  // Future protected API operations can use this helper without reading tokens.
  const request = useCallback(async (path, options = {}) => {
    const currentToken = token.current;
    try {
      return await apiRequest(path, { ...options, token: currentToken });
    } catch (error) {
      if (error.status === 401 && token.current === currentToken) logout();
      throw error;
    }
  }, [logout]);

  return (
    <AuthContext.Provider value={{ user, login, logout, request, isAuthenticated: user !== null }}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthProvider;
