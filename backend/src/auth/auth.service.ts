import jwt from 'jsonwebtoken';
import { Twilio } from 'twilio';
import supabase from '../db/client';
import { User, Gender } from '../types/database';
import { BadRequestError, UnauthorizedError } from '../utils/errors';
import { logger } from '../utils/logger';

const twilioClient = new Twilio(
    process.env.TWILIO_ACCOUNT_SID!,
    process.env.TWILIO_AUTH_TOKEN!
);

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// In-memory OTP store (use Redis in production)
const otpStore = new Map<string, { code: string; expiresAt: number }>();

interface PhoneVerifyData {
    phone_number: string;
    code: string;
    first_name: string;
    last_name: string;
    gender: Gender;
}

interface AppleSignInData {
    id_token: string;
    first_name?: string;
    last_name?: string;
    gender?: Gender;
}

interface GoogleSignInData {
    id_token: string;
    gender?: Gender;
}

interface AuthResult {
    user: User;
    token: string;
    isNewUser: boolean;
    requiresPhone?: boolean;
}

/**
 * Send OTP to phone number
 */
export async function sendPhoneOTP(phoneNumber: string): Promise<void> {
    // Generate 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // Store OTP (expires in 10 minutes)
    otpStore.set(phoneNumber, {
        code,
        expiresAt: Date.now() + 10 * 60 * 1000
    });

    // Send SMS via Twilio
    try {
        await twilioClient.messages.create({
            body: `Your PadelTime verification code is: ${code}`,
            from: process.env.TWILIO_PHONE_NUMBER,
            to: phoneNumber
        });

        logger.info(`OTP sent to ${phoneNumber}`);
    } catch (error) {
        logger.error('Failed to send OTP', error);
        throw new BadRequestError('Failed to send verification code');
    }
}

/**
 * Verify OTP and create/login user
 */
export async function verifyPhoneOTP(data: PhoneVerifyData): Promise<AuthResult> {
    const { phone_number, code, first_name, last_name, gender } = data;

    // Verify OTP
    const storedOTP = otpStore.get(phone_number);
    if (!storedOTP) {
        throw new UnauthorizedError('Invalid or expired verification code');
    }

    if (storedOTP.code !== code) {
        throw new UnauthorizedError('Invalid verification code');
    }

    if (Date.now() > storedOTP.expiresAt) {
        otpStore.delete(phone_number);
        throw new UnauthorizedError('Verification code expired');
    }

    // Clear OTP
    otpStore.delete(phone_number);

    // Check if user exists
    const { data: existingUser } = await supabase
        .from('users')
        .select('*')
        .eq('phone_number', phone_number)
        .is('deleted_at', null)
        .single();

    let user: User;
    let isNewUser = false;

    if (existingUser) {
        user = existingUser;
    } else {
        // Create new user
        const { data: newUser, error } = await supabase
            .from('users')
            .insert({
                first_name,
                last_name,
                phone_number,
                phone_verified_at: new Date().toISOString(),
                gender,
                role: 'USER',
                level: 1,
                points: 0,
                trust_score: 5.0
            })
            .select()
            .single();

        if (error || !newUser) {
            logger.error('Failed to create user', error);
            throw new BadRequestError('Failed to create user account');
        }

        // Create auth identity
        await supabase.from('user_auth_identities').insert({
            user_id: newUser.id,
            provider: 'PHONE',
            provider_subject: phone_number
        });

        user = newUser;
        isNewUser = true;
    }

    // Generate JWT
    const token = generateToken(user);

    return { user, token, isNewUser };
}

/**
 * Sign in with Apple
 */
export async function signInWithApple(data: AppleSignInData): Promise<AuthResult> {
    // Verify Apple ID token (simplified - use proper verification in production)
    const appleUserId = await verifyAppleToken(data.id_token);

    // Check if identity exists
    const { data: identity } = await supabase
        .from('user_auth_identities')
        .select('user_id')
        .eq('provider', 'APPLE')
        .eq('provider_subject', appleUserId)
        .single();

    if (identity) {
        // Existing user
        const { data: user } = await supabase
            .from('users')
            .select('*')
            .eq('id', identity.user_id)
            .is('deleted_at', null)
            .single();

        if (!user) {
            throw new UnauthorizedError('User not found');
        }

        const token = generateToken(user);
        return { user, token, isNewUser: false, requiresPhone: !user.phone_number };
    }

    // New user - requires phone number
    if (!data.first_name || !data.last_name || !data.gender) {
        return {
            user: null as any,
            token: '',
            isNewUser: true,
            requiresPhone: true
        };
    }

    // Create user (phone will be added later)
    throw new BadRequestError('Phone number required for new users');
}

/**
 * Sign in with Google
 */
export async function signInWithGoogle(data: GoogleSignInData): Promise<AuthResult> {
    // Verify Google ID token (simplified - use proper verification in production)
    const googleUser = await verifyGoogleToken(data.id_token);

    // Check if identity exists
    const { data: identity } = await supabase
        .from('user_auth_identities')
        .select('user_id')
        .eq('provider', 'GOOGLE')
        .eq('provider_subject', googleUser.sub)
        .single();

    if (identity) {
        // Existing user
        const { data: user } = await supabase
            .from('users')
            .select('*')
            .eq('id', identity.user_id)
            .is('deleted_at', null)
            .single();

        if (!user) {
            throw new UnauthorizedError('User not found');
        }

        const token = generateToken(user);
        return { user, token, isNewUser: false, requiresPhone: !user.phone_number };
    }

    // New user - requires phone number
    throw new BadRequestError('Phone number required for new users');
}

/**
 * Generate JWT token
 */
function generateToken(user: User): string {
    return jwt.sign(
        {
            userId: user.id,
            role: user.role,
            email: user.email,
            phone: user.phone_number
        },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
}

/**
 * Verify Apple ID token (placeholder - implement proper verification)
 */
async function verifyAppleToken(idToken: string): Promise<string> {
    // TODO: Implement proper Apple ID token verification
    // Use apple-signin-auth or similar library
    return 'apple_user_id';
}

/**
 * Verify Google ID token (placeholder - implement proper verification)
 */
async function verifyGoogleToken(idToken: string): Promise<any> {
    // TODO: Implement proper Google ID token verification
    // Use google-auth-library
    return { sub: 'google_user_id', email: 'user@example.com', given_name: 'John', family_name: 'Doe' };
}

/**
 * Verify JWT token
 */
export function verifyToken(token: string): any {
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch (error) {
        throw new UnauthorizedError('Invalid token');
    }
}
