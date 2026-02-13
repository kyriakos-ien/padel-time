import apiClient, { tokenStorage } from './client';
import { User, Gender } from './types';

// Request/Response types
interface PhoneStartRequest {
    phone_number: string;
}

interface PhoneVerifyRequest {
    phone_number: string;
    code: string;
    first_name: string;
    last_name: string;
    gender: Gender;
}

interface AppleSignInRequest {
    id_token: string;
    first_name?: string;
    last_name?: string;
    gender?: Gender;
}

interface GoogleSignInRequest {
    id_token: string;
    gender?: Gender;
}

interface CompleteAppleSignUpRequest {
    apple_id_token: string;
    phone_number: string;
    otp_code: string;
    first_name: string;
    last_name: string;
    gender: Gender;
}

interface CompleteGoogleSignUpRequest {
    google_id_token: string;
    phone_number: string;
    otp_code: string;
    first_name: string;
    last_name: string;
    gender: Gender;
}

interface LinkAccountRequest {
    id_token: string;
}

interface PhoneLinkRequest {
    phone_number: string;
    code: string;
}

interface PhoneLinkResponse {
    success: boolean;
    user: User;
    message: string;
}

interface EmailSignUpRequest {
    email: string;
    password: string;
    first_name: string;
    last_name: string;
    gender: Gender;
}

interface EmailLoginRequest {
    email: string;
    password: string;
}

interface AuthResponse {
    success: boolean;
    user: User | null;
    token: string | null;
    is_new_user: boolean;
    requires_phone?: boolean;
}

interface MessageResponse {
    success: boolean;
    message: string;
}

// Auth API Service
export const authApi = {
    /**
     * Send OTP to phone number
     */
    async sendOtp(phoneNumber: string): Promise<MessageResponse> {
        const response = await apiClient.post<MessageResponse>('/auth/phone/start', {
            phone_number: phoneNumber,
        } as PhoneStartRequest);
        return response.data;
    },

    /**
     * Verify OTP and sign up/login with phone
     */
    async verifyOtp(data: PhoneVerifyRequest): Promise<AuthResponse> {
        const response = await apiClient.post<AuthResponse>('/auth/phone/verify', data);

        // Store token on successful auth
        if (response.data.token) {
            await tokenStorage.setToken(response.data.token);
        }

        return response.data;
    },

    /**
     * Sign in with Apple
     */
    async signInWithApple(data: AppleSignInRequest): Promise<AuthResponse> {
        const response = await apiClient.post<AuthResponse>('/auth/apple', data);

        // Store token if returned (existing user)
        if (response.data.token) {
            await tokenStorage.setToken(response.data.token);
        }

        return response.data;
    },

    /**
     * Sign in with Google
     */
    async signInWithGoogle(data: GoogleSignInRequest): Promise<AuthResponse> {
        const response = await apiClient.post<AuthResponse>('/auth/google', data);

        // Store token if returned (existing user)
        if (response.data.token) {
            await tokenStorage.setToken(response.data.token);
        }

        // Handle null user for new users who need to complete signup
        return {
            ...response.data,
            user: response.data.user || null,
            token: response.data.token || null,
        };
    },

    /**
     * Complete Apple sign up (after phone verification)
     */
    async completeAppleSignUp(data: CompleteAppleSignUpRequest): Promise<AuthResponse> {
        const response = await apiClient.post<AuthResponse>('/auth/apple/complete', data);

        if (response.data.token) {
            await tokenStorage.setToken(response.data.token);
        }

        return response.data;
    },

    /**
     * Complete Google sign up (after phone verification)
     */
    async completeGoogleSignUp(data: CompleteGoogleSignUpRequest): Promise<AuthResponse> {
        const response = await apiClient.post<AuthResponse>('/auth/google/complete', data);

        if (response.data.token) {
            await tokenStorage.setToken(response.data.token);
        }

        return response.data;
    },

    /**
     * Link Apple account to existing user (requires auth)
     */
    async linkAppleAccount(idToken: string): Promise<MessageResponse> {
        const response = await apiClient.post<MessageResponse>('/auth/apple/link', {
            id_token: idToken,
        } as LinkAccountRequest);
        return response.data;
    },

    /**
     * Link Google account to existing user (requires auth)
     */
    async linkGoogleAccount(idToken: string): Promise<MessageResponse> {
        const response = await apiClient.post<MessageResponse>('/auth/google/link', {
            id_token: idToken,
        } as LinkAccountRequest);
        return response.data;
    },

    /**
     * Link phone number to existing authenticated user
     */
    async linkPhoneNumber(phoneNumber: string, code: string): Promise<PhoneLinkResponse> {
        const response = await apiClient.post<PhoneLinkResponse>('/auth/phone/link', {
            phone_number: phoneNumber,
            code,
        } as PhoneLinkRequest);
        return response.data;
    },

    /**
     * Sign up with email and password
     */
    async signUpWithEmail(data: EmailSignUpRequest): Promise<AuthResponse> {
        const response = await apiClient.post<AuthResponse>('/auth/email/signup', data);

        // Store token on successful signup
        if (response.data.token) {
            await tokenStorage.setToken(response.data.token);
        }

        return response.data;
    },

    /**
     * Login with email and password
     */
    async loginWithEmail(data: EmailLoginRequest): Promise<AuthResponse> {
        const response = await apiClient.post<AuthResponse>('/auth/email/login', data);

        // Store token on successful login
        if (response.data.token) {
            await tokenStorage.setToken(response.data.token);
        }

        return response.data;
    },

    /**
     * Logout - clear stored token
     */
    async logout(): Promise<void> {
        await tokenStorage.removeToken();
    },

    /**
     * Check if user is authenticated
     */
    async isAuthenticated(): Promise<boolean> {
        const token = await tokenStorage.getToken();
        return !!token;
    },

    /**
     * Get stored token
     */
    async getToken(): Promise<string | null> {
        return tokenStorage.getToken();
    },
};

export default authApi;
