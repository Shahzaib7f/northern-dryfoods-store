import { createContext, useContext, useMemo, useState } from 'react';
import { loginAdmin } from '../api';

const AuthContext = createContext(null);

function loadUser() {
  try {
    return JSON.parse(localStorage.getItem('northernDryfoodsUser')) || null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser);
  const [token, setToken] = useState(() => localStorage.getItem('northernDryfoodsToken'));

  const value = useMemo(() => ({
    user,
    token,
    signIn: async (credentials) => {
      const session = await loginAdmin(credentials);
      localStorage.setItem('northernDryfoodsToken', session.token);
      localStorage.setItem('northernDryfoodsUser', JSON.stringify(session.user));
      setToken(session.token);
      setUser(session.user);
      return session.user;
    },
    signOut: () => {
      localStorage.removeItem('northernDryfoodsToken');
      localStorage.removeItem('northernDryfoodsUser');
      setToken(null);
      setUser(null);
    },
  }), [token, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
