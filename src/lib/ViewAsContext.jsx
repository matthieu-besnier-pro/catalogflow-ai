import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from '@/lib/AuthContext';

const KEY = 'cf_view_as';
const ViewAsContext = createContext(null);

export function ViewAsProvider({ children }) {
  const [viewAs, setViewAsState] = useState(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setViewAsState(JSON.parse(raw));
    } catch { /* ignore */ }
  }, []);

  const setViewAs = (u) => {
    setViewAsState(u || null);
    try {
      if (u) localStorage.setItem(KEY, JSON.stringify(u));
      else localStorage.removeItem(KEY);
    } catch { /* ignore */ }
  };

  return (
    <ViewAsContext.Provider value={{ viewAs, setViewAs }}>
      {children}
    </ViewAsContext.Provider>
  );
}

export function useViewAs() {
  return useContext(ViewAsContext) || { viewAs: null, setViewAs: () => {} };
}

/**
 * Utilisateur « effectif » : quand un admin active « Voir en tant que », l'app
 * se comporte comme pour l'utilisateur choisi (rôle + filiales), sans changer
 * la session réelle.
 */
export function useEffectiveUser() {
  const { user } = useAuth();
  const { viewAs, setViewAs } = useViewAs();
  const isRealAdmin = user?.role === 'admin';
  const simulating = !!(isRealAdmin && viewAs);

  return {
    user: simulating ? { ...viewAs, role: viewAs.role || 'user' } : user,
    realUser: user,
    isRealAdmin,
    isSimulating: simulating,
    stopViewAs: () => setViewAs(null),
  };
}
