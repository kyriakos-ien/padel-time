import { create } from 'zustand';
import type { Court, ClubOpenHours } from '../types';
import { getCourts } from '../api/courts';
import { getOperatingHours } from '../api/settings';

interface ClubDataCache {
  clubId: string;
  courts: Court[];
  operatingHours: ClubOpenHours[];
  lastFetched: number;
}

interface ClubDataStore {
  cache: ClubDataCache | null;
  loading: boolean;

  // Get cached data or fetch if needed
  getCourtsAndHours: (clubId: string, forceRefresh?: boolean) => Promise<{
    courts: Court[];
    operatingHours: ClubOpenHours[];
  }>;

  // Invalidate cache (call after settings changes)
  invalidateCache: () => void;

  // Update courts in cache (after create/update/delete)
  updateCourtsCache: (courts: Court[]) => void;

  // Update operating hours in cache
  updateHoursCache: (hours: ClubOpenHours[]) => void;
}

// Cache is valid for 5 minutes
const CACHE_TTL = 5 * 60 * 1000;

export const useClubDataStore = create<ClubDataStore>((set, get) => ({
  cache: null,
  loading: false,

  getCourtsAndHours: async (clubId: string, forceRefresh = false) => {
    const { cache } = get();
    const now = Date.now();

    // Return cached data if valid
    if (
      !forceRefresh &&
      cache &&
      cache.clubId === clubId &&
      now - cache.lastFetched < CACHE_TTL
    ) {
      return {
        courts: cache.courts,
        operatingHours: cache.operatingHours,
      };
    }

    // Fetch fresh data
    set({ loading: true });

    try {
      const [courts, operatingHours] = await Promise.all([
        getCourts(clubId),
        getOperatingHours(clubId),
      ]);

      const newCache: ClubDataCache = {
        clubId,
        courts,
        operatingHours,
        lastFetched: now,
      };

      set({ cache: newCache, loading: false });

      return { courts, operatingHours };
    } catch (error) {
      set({ loading: false });
      throw error;
    }
  },

  invalidateCache: () => {
    set({ cache: null });
  },

  updateCourtsCache: (courts: Court[]) => {
    const { cache } = get();
    if (cache) {
      set({
        cache: {
          ...cache,
          courts,
          lastFetched: Date.now(),
        },
      });
    }
  },

  updateHoursCache: (hours: ClubOpenHours[]) => {
    const { cache } = get();
    if (cache) {
      set({
        cache: {
          ...cache,
          operatingHours: hours,
          lastFetched: Date.now(),
        },
      });
    }
  },
}));
