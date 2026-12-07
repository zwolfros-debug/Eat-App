import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

// "Remember me": session lives in localStorage (survives app restarts) unless the user unticked it,
// then only in sessionStorage (cleared when the app is closed).
const REMEMBER_KEY = 'ot.remember';
export const getRemember = () => { try { return localStorage.getItem(REMEMBER_KEY) !== '0'; } catch { return true; } };
export const setRemember = (v: boolean) => { try { localStorage.setItem(REMEMBER_KEY, v ? '1' : '0'); } catch { /* ignore */ } };
const storage = {
  getItem: (k: string) => { try { return localStorage.getItem(k) ?? sessionStorage.getItem(k); } catch { return null; } },
  setItem: (k: string, v: string) => {
    try {
      if (getRemember()) { localStorage.setItem(k, v); sessionStorage.removeItem(k); }
      else { sessionStorage.setItem(k, v); localStorage.removeItem(k); }
    } catch { /* ignore */ }
  },
  removeItem: (k: string) => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch { /* ignore */ } },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'ot.auth', storage: typeof window !== 'undefined' ? storage : undefined },
  realtime: { params: { eventsPerSecond: 10 } },
});
