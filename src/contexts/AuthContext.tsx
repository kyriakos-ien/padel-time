import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { authApi, userApi, tokenStorage } from '../services/api';
import { User, Gender } from '../services/api/types';

// Auth state
interface AuthState {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    isInitialized: boolean;
}

// Auth actions
interface AuthActions {
    // Email auth
    signUpWithEmail: (data: {
        email: string;
        password: string;
        first_name: string;
        last_name: string;
        gender: Gender;
    }) => Promise<{ success: boolean; error?: string }>;

    loginWithEmail: (data: {
        email: string;
        password: string;
    }) => Promise<{ success: boolean; error?: string }>;

    // Phone auth
    sendOtp: (phoneNumber: string) => Promise<{ success: boolean; error?: string }>;
    verifyOtp: (data: {
        phone_number: string;
        code: string;
        first_name: string;
        last_name: string;
        gender: Gender;
    }) => Promise<{ success: boolean; isNewUser?: boolean; error?: string }>;

    // Social auth
    signInWithApple: (idToken: string, userData?: {
        first_name?: string;
        last_name?: string;
        gender?: Gender;
    }) => Promise<{ success: boolean; requiresPhone?: boolean; error?: string }>;

    signInWithGoogle: (idToken: string, gender?: Gender) => Promise<{
        success: boolean;
        requiresPhone?: boolean;
        error?: string;
    }>;

    // Complete social signup (after phone verification)
    completeAppleSignUp: (data: {
        apple_id_token: string;
        phone_number: string;
        otp_code: string;
        first_name: string;
        last_name: string;
        gender: Gender;
    }) => Promise<{ success: boolean; error?: string }>;

    completeGoogleSignUp: (data: {
        google_id_token: string;
        phone_number: string;
        otp_code: string;
        first_name: string;
        last_name: string;
        gender: Gender;
    }) => Promise<{ success: boolean; error?: string }>;

    // Account linking
    linkAppleAccount: (idToken: string) => Promise<{ success: boolean; error?: string }>;
    linkGoogleAccount: (idToken: string) => Promise<{ success: boolean; error?: string }>;
    linkPhoneNumber: (phoneNumber: string, code: string) => Promise<{ success: boolean; error?: string }>;

    // Profile management
    updateProfile: (data: {
        first_name?: string;
        last_name?: string;
        email?: string | null;
        level?: number;
        date_of_birth?: string | null;
        avatar_url?: string | null;
        strong_hand?: 'LEFT' | 'RIGHT' | null;
        preferred_court_side?: 'LEFT' | 'RIGHT' | null;
        preferred_time_of_day?: 'MORNING' | 'AFTERNOON' | 'EVENING' | null;
    }) => Promise<{ success: boolean; error?: string }>;

    // Session management
    logout: () => Promise<void>;
    refreshUser: () => Promise<void>;
    setUser: (user: User) => void;
}

interface AuthContextValue extends AuthState, AuthActions {}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface AuthProviderProps {
    children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
    const [state, setState] = useState<AuthState>({
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        isInitialized: false,
    });

    // Initialize auth state from stored token
    useEffect(() => {
        initializeAuth();
    }, []);

    const initializeAuth = async () => {
        try {
            const token = await tokenStorage.getToken();
            if (token) {
                // Token exists, try to fetch user profile
                // For now, just mark as authenticated
                // In production, you'd validate the token and fetch user data
                setState(prev => ({
                    ...prev,
                    token,
                    isAuthenticated: true,
                    isInitialized: true,
                }));
            } else {
                setState(prev => ({
                    ...prev,
                    isInitialized: true,
                }));
            }
        } catch (error) {
            console.error('Auth initialization error:', error);
            setState(prev => ({
                ...prev,
                isInitialized: true,
            }));
        }
    };

    const setLoading = (isLoading: boolean) => {
        setState(prev => ({ ...prev, isLoading }));
    };

    const setAuthSuccess = (user: User, token: string) => {
        setState(prev => ({
            ...prev,
            user,
            token,
            isAuthenticated: true,
            isLoading: false,
        }));
    };

    // Email Sign Up
    const signUpWithEmail = useCallback(async (data: {
        email: string;
        password: string;
        first_name: string;
        last_name: string;
        gender: Gender;
    }) => {
        setLoading(true);
        try {
            const response = await authApi.signUpWithEmail(data);
            if (response.user && response.token) {
                setAuthSuccess(response.user, response.token);
            }
            return { success: true };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to create account',
            };
        }
    }, []);

    // Email Login
    const loginWithEmail = useCallback(async (data: {
        email: string;
        password: string;
    }) => {
        setLoading(true);
        try {
            const response = await authApi.loginWithEmail(data);
            if (response.user && response.token) {
                setAuthSuccess(response.user, response.token);
            }
            return { success: true };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Invalid email or password',
            };
        }
    }, []);

    // Phone OTP
    const sendOtp = useCallback(async (phoneNumber: string) => {
        setLoading(true);
        try {
            await authApi.sendOtp(phoneNumber);
            setLoading(false);
            return { success: true };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to send OTP',
            };
        }
    }, []);

    const verifyOtp = useCallback(async (data: {
        phone_number: string;
        code: string;
        first_name: string;
        last_name: string;
        gender: Gender;
    }) => {
        setLoading(true);
        try {
            const response = await authApi.verifyOtp(data);
            setAuthSuccess(response.user, response.token);
            return { success: true, isNewUser: response.is_new_user };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Invalid verification code',
            };
        }
    }, []);

    // Apple Sign In
    const signInWithApple = useCallback(async (
        idToken: string,
        userData?: { first_name?: string; last_name?: string; gender?: Gender }
    ) => {
        setLoading(true);
        try {
            const response = await authApi.signInWithApple({
                id_token: idToken,
                ...userData,
            });

            if (response.requires_phone) {
                setLoading(false);
                return { success: true, requiresPhone: true };
            }

            setAuthSuccess(response.user, response.token);
            return { success: true, requiresPhone: false };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Apple sign in failed',
            };
        }
    }, []);

    // Google Sign In
    const signInWithGoogle = useCallback(async (idToken: string, gender?: Gender) => {
        setLoading(true);
        try {
            const response = await authApi.signInWithGoogle({
                id_token: idToken,
                gender,
            });

            // New user - needs phone verification
            if (response.requires_phone || !response.user || !response.token) {
                setLoading(false);
                return { success: true, requiresPhone: true };
            }

            // Existing user - sign in complete
            setAuthSuccess(response.user, response.token);
            return { success: true, requiresPhone: false };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Google sign in failed',
            };
        }
    }, []);

    // Complete Apple Sign Up
    const completeAppleSignUp = useCallback(async (data: {
        apple_id_token: string;
        phone_number: string;
        otp_code: string;
        first_name: string;
        last_name: string;
        gender: Gender;
    }) => {
        setLoading(true);
        try {
            const response = await authApi.completeAppleSignUp(data);
            setAuthSuccess(response.user, response.token);
            return { success: true };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Sign up failed',
            };
        }
    }, []);

    // Complete Google Sign Up
    const completeGoogleSignUp = useCallback(async (data: {
        google_id_token: string;
        phone_number: string;
        otp_code: string;
        first_name: string;
        last_name: string;
        gender: Gender;
    }) => {
        setLoading(true);
        try {
            const response = await authApi.completeGoogleSignUp(data);
            setAuthSuccess(response.user, response.token);
            return { success: true };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Sign up failed',
            };
        }
    }, []);

    // Link Apple Account
    const linkAppleAccount = useCallback(async (idToken: string) => {
        setLoading(true);
        try {
            await authApi.linkAppleAccount(idToken);
            setLoading(false);
            return { success: true };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to link Apple account',
            };
        }
    }, []);

    // Link Google Account
    const linkGoogleAccount = useCallback(async (idToken: string) => {
        setLoading(true);
        try {
            await authApi.linkGoogleAccount(idToken);
            setLoading(false);
            return { success: true };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to link Google account',
            };
        }
    }, []);

    // Link Phone Number
    const linkPhoneNumber = useCallback(async (phoneNumber: string, code: string) => {
        setLoading(true);
        try {
            const response = await authApi.linkPhoneNumber(phoneNumber, code);
            setState(prev => ({ ...prev, user: response.user, isLoading: false }));
            return { success: true };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to verify phone number',
            };
        }
    }, []);

    // Update profile
    const updateProfile = useCallback(async (data: {
        first_name?: string;
        last_name?: string;
        email?: string | null;
        level?: number;
        date_of_birth?: string | null;
        avatar_url?: string | null;
        strong_hand?: 'LEFT' | 'RIGHT' | null;
        preferred_court_side?: 'LEFT' | 'RIGHT' | null;
        preferred_time_of_day?: 'MORNING' | 'AFTERNOON' | 'EVENING' | null;
    }) => {
        setLoading(true);
        try {
            const updatedUser = await userApi.updateProfile(data);
            setState(prev => ({ ...prev, user: updatedUser, isLoading: false }));
            return { success: true };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to update profile',
            };
        }
    }, []);

    // Logout
    const logout = useCallback(async () => {
        await authApi.logout();
        setState({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,
            isInitialized: true,
        });
    }, []);

    // Refresh user data
    const refreshUser = useCallback(async () => {
        try {
            const user = await userApi.getProfile();
            setState(prev => ({ ...prev, user }));
        } catch (error) {
            console.error('Failed to refresh user:', error);
        }
    }, []);

    // Set user manually (for updates)
    const setUser = useCallback((user: User) => {
        setState(prev => ({ ...prev, user }));
    }, []);

    const value: AuthContextValue = {
        ...state,
        signUpWithEmail,
        loginWithEmail,
        sendOtp,
        verifyOtp,
        signInWithApple,
        signInWithGoogle,
        completeAppleSignUp,
        completeGoogleSignUp,
        linkAppleAccount,
        linkGoogleAccount,
        linkPhoneNumber,
        updateProfile,
        logout,
        refreshUser,
        setUser,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}

export default AuthContext;
