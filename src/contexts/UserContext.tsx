import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { userApi } from '../services/api';
import { User } from '../services/api/types';

interface UserStats {
    matches_played: number;
    matches_won: number;
    win_rate: number;
    current_streak: number;
    level: number;
    points: number;
    rank: number;
}

interface LeaderboardEntry {
    rank: number;
    user: User;
    points: number;
    matches_played: number;
    win_rate: number;
}

interface UserState {
    profile: User | null;
    stats: UserStats | null;
    friends: User[];
    leaderboard: LeaderboardEntry[];
    isLoading: boolean;
    error: string | null;
}

interface UserActions {
    fetchProfile: () => Promise<User | null>;
    updateProfile: (data: {
        first_name?: string;
        last_name?: string;
        email?: string;
        strong_hand?: 'LEFT' | 'RIGHT';
        preferred_court_side?: 'LEFT' | 'RIGHT';
        preferred_time_of_day?: 'MORNING' | 'AFTERNOON' | 'EVENING';
    }) => Promise<{ success: boolean; user?: User; error?: string }>;
    fetchStats: () => Promise<void>;
    fetchFriends: () => Promise<void>;
    fetchLeaderboard: (params?: {
        limit?: number;
        offset?: number;
        city?: string;
    }) => Promise<void>;
    addFriend: (userId: string) => Promise<{ success: boolean; error?: string }>;
    removeFriend: (userId: string) => Promise<{ success: boolean; error?: string }>;
    deleteAccount: () => Promise<{ success: boolean; error?: string }>;
    clearError: () => void;
    clearProfile: () => void;
}

interface UserContextValue extends UserState, UserActions {}

const UserContext = createContext<UserContextValue | undefined>(undefined);

interface UserProviderProps {
    children: ReactNode;
}

export function UserProvider({ children }: UserProviderProps) {
    const [state, setState] = useState<UserState>({
        profile: null,
        stats: null,
        friends: [],
        leaderboard: [],
        isLoading: false,
        error: null,
    });

    const setLoading = (isLoading: boolean) => {
        setState(prev => ({ ...prev, isLoading, error: null }));
    };

    const setError = (error: string) => {
        setState(prev => ({ ...prev, error, isLoading: false }));
    };

    const fetchProfile = useCallback(async (): Promise<User | null> => {
        setLoading(true);
        try {
            const profile = await userApi.getProfile();
            setState(prev => ({
                ...prev,
                profile,
                isLoading: false,
            }));
            return profile;
        } catch (error: any) {
            setError(error.response?.data?.error?.message || 'Failed to fetch profile');
            return null;
        }
    }, []);

    const updateProfile = useCallback(async (data: {
        first_name?: string;
        last_name?: string;
        email?: string;
        strong_hand?: 'LEFT' | 'RIGHT';
        preferred_court_side?: 'LEFT' | 'RIGHT';
        preferred_time_of_day?: 'MORNING' | 'AFTERNOON' | 'EVENING';
    }) => {
        setLoading(true);
        try {
            const user = await userApi.updateProfile(data);
            setState(prev => ({
                ...prev,
                profile: user,
                isLoading: false,
            }));
            return { success: true, user };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to update profile',
            };
        }
    }, []);

    const fetchStats = useCallback(async () => {
        setLoading(true);
        try {
            const stats = await userApi.getMyStats();
            setState(prev => ({
                ...prev,
                stats,
                isLoading: false,
            }));
        } catch (error: any) {
            setError(error.response?.data?.error?.message || 'Failed to fetch stats');
        }
    }, []);

    const fetchFriends = useCallback(async () => {
        setLoading(true);
        try {
            const friends = await userApi.getFriends();
            setState(prev => ({
                ...prev,
                friends,
                isLoading: false,
            }));
        } catch (error: any) {
            setError(error.response?.data?.error?.message || 'Failed to fetch friends');
        }
    }, []);

    const fetchLeaderboard = useCallback(async (params?: {
        limit?: number;
        offset?: number;
        city?: string;
    }) => {
        setLoading(true);
        try {
            const leaderboard = await userApi.getLeaderboard(params);
            setState(prev => ({
                ...prev,
                leaderboard,
                isLoading: false,
            }));
        } catch (error: any) {
            setError(error.response?.data?.error?.message || 'Failed to fetch leaderboard');
        }
    }, []);

    const addFriend = useCallback(async (userId: string) => {
        setLoading(true);
        try {
            await userApi.addFriend(userId);
            // Refresh friends list
            const friends = await userApi.getFriends();
            setState(prev => ({
                ...prev,
                friends,
                isLoading: false,
            }));
            return { success: true };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to add friend',
            };
        }
    }, []);

    const removeFriend = useCallback(async (userId: string) => {
        setLoading(true);
        try {
            await userApi.removeFriend(userId);
            // Remove from local state
            setState(prev => ({
                ...prev,
                friends: prev.friends.filter(f => f.id !== userId),
                isLoading: false,
            }));
            return { success: true };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to remove friend',
            };
        }
    }, []);

    const deleteAccount = useCallback(async () => {
        setLoading(true);
        try {
            await userApi.deleteAccount();
            setState(prev => ({
                ...prev,
                profile: null,
                stats: null,
                friends: [],
                isLoading: false,
            }));
            return { success: true };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to delete account',
            };
        }
    }, []);

    const clearError = useCallback(() => {
        setState(prev => ({ ...prev, error: null }));
    }, []);

    const clearProfile = useCallback(() => {
        setState({
            profile: null,
            stats: null,
            friends: [],
            leaderboard: [],
            isLoading: false,
            error: null,
        });
    }, []);

    const value: UserContextValue = {
        ...state,
        fetchProfile,
        updateProfile,
        fetchStats,
        fetchFriends,
        fetchLeaderboard,
        addFriend,
        removeFriend,
        deleteAccount,
        clearError,
        clearProfile,
    };

    return (
        <UserContext.Provider value={value}>
            {children}
        </UserContext.Provider>
    );
}

export function useUser() {
    const context = useContext(UserContext);
    if (context === undefined) {
        throw new Error('useUser must be used within a UserProvider');
    }
    return context;
}

export default UserContext;
