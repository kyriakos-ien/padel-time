import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { setUser, setClubContext } from '../lib/sentry';
import type { User, Club } from '../types';

// Lazy reference to queryClient — set from App.tsx to avoid circular imports
let _queryClient: { clear: () => void } | null = null;
export function setQueryClientRef(qc: { clear: () => void }) {
  _queryClient = qc;
}

interface AuthStore {
  user: User | null;
  token: string | null;
  club: Club | null;
  clubs: Club[];
  isAuthenticated: boolean;
  setAuth: (user: User, token: string) => void;
  setClub: (club: Club) => void;
  setClubs: (clubs: Club[]) => void;
  switchClub: (club: Club) => void;
  addClub: (club: Club) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      club: null,
      clubs: [],
      isAuthenticated: false,
      setAuth: (user, token) => {
        // Set Sentry user context
        setUser({ id: user.id, email: user.email, role: user.role });
        set({ user, token, isAuthenticated: true });
      },
      setClub: (club) => {
        setClubContext({ id: club.id, name: club.name });
        set({ club });
      },
      setClubs: (clubs) => set({ clubs }),
      switchClub: (club) => {
        _queryClient?.clear();
        setClubContext({ id: club.id, name: club.name });
        set({ club });
      },
      addClub: (club) => set((state) => ({
        clubs: [...state.clubs, club],
        club
      })),
      logout: () => {
        _queryClient?.clear();
        // Clear Sentry user context
        setUser(null);
        setClubContext(null);
        set({ user: null, token: null, club: null, clubs: [], isAuthenticated: false });
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        club: state.club,
        clubs: state.clubs,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
