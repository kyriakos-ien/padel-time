import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, Club } from '../types';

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
        localStorage.setItem('token', token);
        set({ user, token, isAuthenticated: true });
      },
      setClub: (club) => set({ club }),
      setClubs: (clubs) => set({ clubs }),
      switchClub: (club) => set({ club }),
      addClub: (club) => set((state) => ({
        clubs: [...state.clubs, club],
        club
      })),
      logout: () => {
        localStorage.removeItem('token');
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
