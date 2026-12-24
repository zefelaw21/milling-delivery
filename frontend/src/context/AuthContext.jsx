import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('mill_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('mill_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('mill_token')));
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [pendingRedirect, setPendingRedirect] = useState('');
  const [loginNoticeRole, setLoginNoticeRole] = useState('');
  const [loginNoticeUserId, setLoginNoticeUserId] = useState('');
  const suppressAuthPromptRef = useRef(false);

  const openLoginModal = useCallback((opts = {}) => {
    suppressAuthPromptRef.current = false;
    setRegisterModalOpen(false);
    if (opts && typeof opts === 'object' && !opts.nativeEvent && !opts.target) {
      setPendingRedirect(opts.redirectTo || '');
      setLoginNoticeRole(opts.noticeRole || '');
      setLoginNoticeUserId(opts.noticeUserId || '');
    } else {
      setPendingRedirect('');
      setLoginNoticeRole('');
      setLoginNoticeUserId('');
    }
    setLoginModalOpen(true);
  }, []);

  const closeLoginModal = useCallback(() => {
    setLoginModalOpen(false);
    setPendingRedirect('');
    setLoginNoticeRole('');
    setLoginNoticeUserId('');
  }, []);

  const openRegisterModal = useCallback(() => {
    suppressAuthPromptRef.current = false;
    setLoginModalOpen(false);
    setRegisterModalOpen(true);
  }, []);
  const closeRegisterModal = useCallback(() => {
    setRegisterModalOpen(false);
    setPendingRedirect('');
    setLoginNoticeRole('');
    setLoginNoticeUserId('');
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    suppressAuthPromptRef.current = false;
    localStorage.setItem('mill_token', nextToken);
    localStorage.setItem('mill_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback((preservePrompt = false) => {
    if (!preservePrompt) {
      suppressAuthPromptRef.current = true;
      setTimeout(() => {
        suppressAuthPromptRef.current = false;
      }, 600);
      setLoginModalOpen(false);
      setRegisterModalOpen(false);
      setPendingRedirect('');
      setLoginNoticeRole('');
      setLoginNoticeUserId('');
      window.dispatchEvent(new Event('mill:logged_out'));
    }
    localStorage.removeItem('mill_token');
    localStorage.removeItem('mill_user');
    setToken(null);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      const fetchedUser = res.data.data.user;
      setUser(fetchedUser);
      localStorage.setItem('mill_user', JSON.stringify(fetchedUser));
    } catch {
      logout();
    } finally {
      setLoading(false);
    }
  }, [token, logout]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    const onLangChanged = (e) => {
      const nextLang = e?.detail?.preferredLanguage;
      if (!nextLang) return;
      setUser((prev) => (prev ? { ...prev, preferredLanguage: nextLang } : prev));
    };
    window.addEventListener('mill:language_changed', onLangChanged);
    return () => window.removeEventListener('mill:language_changed', onLangChanged);
  }, []);

  const login = async (credentials) => {
    const res = await api.post('/auth/login', credentials);
    persistSession(res.data.data.token, res.data.data.user);
    return res.data.data.user;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    persistSession(res.data.data.token, res.data.data.user);
    return res.data.data.user;
  };

  const updateUserLocal = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('mill_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        logout,
        refreshProfile,
        updateUserLocal,
        loginModalOpen,
        openLoginModal,
        closeLoginModal,
        pendingRedirect,
        loginNoticeRole,
        loginNoticeUserId,
        suppressAuthPromptRef,
        registerModalOpen,
        openRegisterModal,
        closeRegisterModal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
