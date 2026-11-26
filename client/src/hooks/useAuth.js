import { useEffect, useState } from 'react';
import * as api from '../api.js';

export default function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.me().then(setUser).catch(() => {}).finally(() => setLoading(false));
  }, []);
  return {
    user, loading,
    register: async (b) => { const u = await api.register(b); setUser(u); return u; },
    login: async (b) => { const u = await api.login(b); setUser(u); return u; },
    logout: async () => { await api.logout().catch(() => {}); setUser(null); },
  };
}