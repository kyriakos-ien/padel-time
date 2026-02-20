import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { clubOwnerApi, getErrorMessage } from '../services/api';
import type { ClubOwnerClub } from '../services/api/clubOwner';

interface ClubOwnerState {
    club: ClubOwnerClub | null;
    clubId: string | null;
    loading: boolean;
    error: string | null;
}

interface ClubOwnerContextValue extends ClubOwnerState {
    refetchClub: () => Promise<void>;
}

const ClubOwnerContext = createContext<ClubOwnerContextValue | undefined>(undefined);

interface ClubOwnerProviderProps {
    children: ReactNode;
}

export function ClubOwnerProvider({ children }: ClubOwnerProviderProps) {
    const [state, setState] = useState<ClubOwnerState>({
        club: null,
        clubId: null,
        loading: true,
        error: null,
    });

    const fetchClubs = useCallback(async (signal?: AbortSignal) => {
        setState(prev => ({ ...prev, loading: true, error: null }));
        try {
            const clubs = await clubOwnerApi.getMyClubs({ signal });
            if (clubs.length > 0) {
                setState({
                    club: clubs[0],
                    clubId: clubs[0].id,
                    loading: false,
                    error: null,
                });
            } else {
                setState({
                    club: null,
                    clubId: null,
                    loading: false,
                    error: 'No club found. Please create a club first.',
                });
            }
        } catch (err: any) {
            if (err?.name === 'CanceledError' || signal?.aborted) return;
            setState({
                club: null,
                clubId: null,
                loading: false,
                error: getErrorMessage(err),
            });
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        fetchClubs(controller.signal);
        return () => controller.abort();
    }, [fetchClubs]);

    const refetchClub = useCallback(async () => {
        await fetchClubs();
    }, [fetchClubs]);

    return (
        <ClubOwnerContext.Provider value={{ ...state, refetchClub }}>
            {children}
        </ClubOwnerContext.Provider>
    );
}

export function useClubOwner() {
    const context = useContext(ClubOwnerContext);
    if (context === undefined) {
        throw new Error('useClubOwner must be used within a ClubOwnerProvider');
    }
    return context;
}
