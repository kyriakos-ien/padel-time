import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { Gender } from '../services/api/types';

// Auth provider types
export type AuthProvider = 'apple' | 'google' | 'email';

// Onboarding data collected across screens
interface OnboardingData {
    // Auth info
    authProvider: AuthProvider | null;
    socialIdToken: string | null;
    socialUserInfo: {
        email?: string;
        firstName?: string;
        lastName?: string;
    } | null;

    // Phone verification
    phoneNumber: string;
    countryCode: string;
    otpCode: string;

    // Profile (collected if not from social auth)
    firstName: string;
    lastName: string;
    gender: Gender | null;

    // Skill level
    skillLevel: number; // 1-7

    // Location
    latitude: number | null;
    longitude: number | null;
    city: string;
}

interface OnboardingContextValue {
    data: OnboardingData;

    // Auth methods
    setAuthProvider: (provider: AuthProvider, idToken?: string, userInfo?: OnboardingData['socialUserInfo']) => void;

    // Phone methods
    setPhoneNumber: (countryCode: string, phoneNumber: string) => void;
    setOtpCode: (code: string) => void;

    // Profile methods
    setProfile: (firstName: string, lastName: string, gender: Gender) => void;

    // Skill methods
    setSkillLevel: (level: number) => void;

    // Location methods
    setLocation: (latitude: number | null, longitude: number | null, city: string) => void;

    // Utility
    reset: () => void;
    hasNameFromSocialAuth: () => boolean;
}

const initialData: OnboardingData = {
    authProvider: null,
    socialIdToken: null,
    socialUserInfo: null,
    phoneNumber: '',
    countryCode: '+30',
    otpCode: '',
    firstName: '',
    lastName: '',
    gender: null,
    skillLevel: 3, // Default to intermediate
    latitude: null,
    longitude: null,
    city: '',
};

const OnboardingContext = createContext<OnboardingContextValue | undefined>(undefined);

interface OnboardingProviderProps {
    children: ReactNode;
}

export function OnboardingProvider({ children }: OnboardingProviderProps) {
    const [data, setData] = useState<OnboardingData>(initialData);

    const setAuthProvider = useCallback((
        provider: AuthProvider,
        idToken?: string,
        userInfo?: OnboardingData['socialUserInfo']
    ) => {
        setData(prev => ({
            ...prev,
            authProvider: provider,
            socialIdToken: idToken || null,
            socialUserInfo: userInfo || null,
            // Pre-fill name if provided by social auth
            firstName: userInfo?.firstName || prev.firstName,
            lastName: userInfo?.lastName || prev.lastName,
        }));
    }, []);

    const setPhoneNumber = useCallback((countryCode: string, phoneNumber: string) => {
        setData(prev => ({
            ...prev,
            countryCode,
            phoneNumber,
        }));
    }, []);

    const setOtpCode = useCallback((code: string) => {
        setData(prev => ({
            ...prev,
            otpCode: code,
        }));
    }, []);

    const setProfile = useCallback((firstName: string, lastName: string, gender: Gender) => {
        setData(prev => ({
            ...prev,
            firstName,
            lastName,
            gender,
        }));
    }, []);

    const setSkillLevel = useCallback((level: number) => {
        setData(prev => ({
            ...prev,
            skillLevel: level,
        }));
    }, []);

    const setLocation = useCallback((latitude: number | null, longitude: number | null, city: string) => {
        setData(prev => ({
            ...prev,
            latitude,
            longitude,
            city,
        }));
    }, []);

    const reset = useCallback(() => {
        setData(initialData);
    }, []);

    // Check if we got name from Apple/Google (can skip profile screen)
    const hasNameFromSocialAuth = useCallback(() => {
        return !!(data.socialUserInfo?.firstName && data.socialUserInfo?.lastName);
    }, [data.socialUserInfo]);

    const value: OnboardingContextValue = {
        data,
        setAuthProvider,
        setPhoneNumber,
        setOtpCode,
        setProfile,
        setSkillLevel,
        setLocation,
        reset,
        hasNameFromSocialAuth,
    };

    return (
        <OnboardingContext.Provider value={value}>
            {children}
        </OnboardingContext.Provider>
    );
}

export function useOnboarding() {
    const context = useContext(OnboardingContext);
    if (context === undefined) {
        throw new Error('useOnboarding must be used within an OnboardingProvider');
    }
    return context;
}

export default OnboardingContext;
