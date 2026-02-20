import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { authApi, userApi, tokenStorage } from '../services/api';
import { User, Gender } from '../services/api/types';

// Pending signup data (collected during onboarding, before account creation)
interface PendingSignupData {
    email: string;
    password: string;
    first_name: string;
    last_name: string;
    gender: Gender;
    level?: number;
    location?: string;
}

// Auth state
interface AuthState {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    isInitialized: boolean;
    pendingSignup: PendingSignupData | null;
}

// Auth actions
interface AuthActions {
    // Pending signup (stores data without creating account)
    setPendingSignup: (data: {
        email: string;
        password: string;
        first_name: string;
        last_name: string;
        gender: Gender;
    }) => void;

    updatePendingSignup: (data: Partial<PendingSignupData>) => void;

    clearPendingSignup: () => void;

    // Complete email signup (creates account after phone verification)
    completeEmailSignUp: (data: {
        phone_number: string;
        code: string;
    }) => Promise<{ success: boolean; error?: string }>;

    // Email auth (legacy - for direct signup without phone verification)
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
        gender?: Gender;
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
        pendingSignup: null,
    });

    // Initialize auth state from stored token
    useEffect(() => {
        initializeAuth();
    }, []);

    const initializeAuth = async () => {
        try {
            const token = await tokenStorage.getToken();
            if (token) {
                // Validate token by fetching user profile from server
                try {
                    const user = await userApi.getProfile();
                    setState(prev => ({
                        ...prev,
                        user,
                        token,
                        isAuthenticated: true,
                        isInitialized: true,
                    }));
                } catch (validationError) {
                    // Token is invalid/expired — clear it
                    console.warn('Stored token is invalid, clearing:', validationError);
                    await tokenStorage.removeToken();
                    setState(prev => ({
                        ...prev,
                        user: null,
                        token: null,
                        isAuthenticated: false,
                        isInitialized: true,
                    }));
                }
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
            pendingSignup: null, // Clear pending signup on successful auth
        }));
    };

    // Pending signup functions (for collecting data before phone verification)
    const setPendingSignup = useCallback((data: {
        email: string;
        password: string;
        first_name: string;
        last_name: string;
        gender: Gender;
    }) => {
        setState(prev => ({
            ...prev,
            pendingSignup: {
                ...data,
                level: prev.pendingSignup?.level,
                location: prev.pendingSignup?.location,
            },
        }));
    }, []);

    const updatePendingSignup = useCallback((data: Partial<PendingSignupData>) => {
        setState(prev => ({
            ...prev,
            pendingSignup: prev.pendingSignup
                ? { ...prev.pendingSignup, ...data }
                : null,
        }));
    }, []);

    const clearPendingSignup = useCallback(() => {
        setState(prev => ({ ...prev, pendingSignup: null }));
    }, []);

    // Complete email signup (creates account after phone verification)
    const completeEmailSignUp = useCallback(async (data: {
        phone_number: string;
        code: string;
    }) => {
        if (!state.pendingSignup) {
            return { success: false, error: 'No pending signup data' };
        }

        setLoading(true);
        try {
            // First, create the account with email/password
            const signupResponse = await authApi.signUpWithEmail({
                email: state.pendingSignup.email,
                password: state.pendingSignup.password,
                first_name: state.pendingSignup.first_name,
                last_name: state.pendingSignup.last_name,
                gender: state.pendingSignup.gender,
            });

            if (!signupResponse.user || !signupResponse.token) {
                setLoading(false);
                return { success: false, error: 'Failed to create account' };
            }

            // Account created, now link the phone number
            const linkResponse = await authApi.linkPhoneNumber(data.phone_number, data.code);

            // Update profile with skill level if set
            if (state.pendingSignup.level) {
                await userApi.updateProfile({ level: state.pendingSignup.level });
            }

            // Set auth success with the user from link response (which includes phone)
            setAuthSuccess(linkResponse.user, signupResponse.token);
            return { success: true };
        } catch (error: any) {
            setLoading(false);
            return {
                success: false,
                error: error.response?.data?.error?.message || 'Failed to complete signup',
            };
        }
    }, [state.pendingSignup]);

    // Email Sign Up (legacy - creates account immediately)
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
        gender?: Gender;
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
            pendingSignup: null,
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
        setPendingSignup,
        updatePendingSignup,
        clearPendingSignup,
        completeEmailSignUp,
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
