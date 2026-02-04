import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { Twilio } from 'twilio';
import { OAuth2Client } from 'google-auth-library';
import supabase from '../db/client';
import { User, Gender } from '../types/database';
import { BadRequestError, UnauthorizedError } from '../utils/errors';
import { logger } from '../utils/logger';

const BCRYPT_ROUNDS = 10;

const twilioClient = new Twilio(
    process.env.TWILIO_ACCOUNT_SID!,
    process.env.TWILIO_AUTH_TOKEN!
);

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// Initialize Google OAuth2Client
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;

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

interface CompleteGoogleSignUpData {
    google_id_token: string;
    phone_number: string;
    otp_code: string;
    first_name: string;
    last_name: string;
    gender: Gender;
}

interface AuthResult {
    user: User;
    token: string;
    isNewUser: boolean;
    requiresPhone?: boolean;
}

interface EmailSignUpData {
    email: string;
    password: string;
    first_name: string;
    last_name: string;
    gender: Gender;
}

interface EmailLoginData {
    email: string;
    password: string;
}

// Dev mode: use fixed OTP code for testing (set DEV_MODE=true in .env)
const DEV_MODE = process.env.DEV_MODE === 'true' || process.env.NODE_ENV === 'development';
const DEV_OTP_CODE = '123456';

/**
 * Send OTP to phone number
 */
export async function sendPhoneOTP(phoneNumber: string): Promise<void> {
    // In dev mode, use fixed code and skip SMS
    if (DEV_MODE) {
        otpStore.set(phoneNumber, {
            code: DEV_OTP_CODE,
            expiresAt: Date.now() + 10 * 60 * 1000
        });
        logger.info(`[DEV MODE] OTP for ${phoneNumber}: ${DEV_OTP_CODE}`);
        return;
    }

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
    // Verify Google ID token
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

    // New user - requires phone number and profile info
    // Return a response indicating signup is needed
    return {
        user: null as any,
        token: '',
        isNewUser: true,
        requiresPhone: true
    };
}

/**
 * Complete Google sign up after phone verification
 */
export async function completeGoogleSignUp(data: CompleteGoogleSignUpData): Promise<AuthResult> {
    const { google_id_token, phone_number, otp_code, first_name, last_name, gender } = data;

    // Verify OTP
    const storedOTP = otpStore.get(phone_number);
    if (!storedOTP) {
        throw new UnauthorizedError('Invalid or expired verification code');
    }

    if (storedOTP.code !== otp_code) {
        throw new UnauthorizedError('Invalid verification code');
    }

    if (Date.now() > storedOTP.expiresAt) {
        otpStore.delete(phone_number);
        throw new UnauthorizedError('Verification code expired');
    }

    // Clear OTP
    otpStore.delete(phone_number);

    // Verify Google token
    const googleUser = await verifyGoogleToken(google_id_token);

    // Check if Google identity already exists
    const { data: existingIdentity } = await supabase
        .from('user_auth_identities')
        .select('user_id')
        .eq('provider', 'GOOGLE')
        .eq('provider_subject', googleUser.sub)
        .single();

    if (existingIdentity) {
        throw new BadRequestError('Google account already linked to another user');
    }

    // Check if phone number already exists
    const { data: existingUserByPhone } = await supabase
        .from('users')
        .select('*')
        .eq('phone_number', phone_number)
        .is('deleted_at', null)
        .single();

    if (existingUserByPhone) {
        throw new BadRequestError('Phone number already registered');
    }

    // Create new user
    const { data: newUser, error: userError } = await supabase
        .from('users')
        .insert({
            first_name,
            last_name,
            phone_number,
            phone_verified_at: new Date().toISOString(),
            email: googleUser.email || null,
            gender,
            role: 'USER',
            level: 1,
            points: 0,
            trust_score: 5.0
        })
        .select()
        .single();

    if (userError || !newUser) {
        logger.error('Failed to create user', userError);
        throw new BadRequestError('Failed to create user account');
    }

    // Create Google auth identity
    const { error: identityError } = await supabase
        .from('user_auth_identities')
        .insert({
            user_id: newUser.id,
            provider: 'GOOGLE',
            provider_subject: googleUser.sub
        });

    if (identityError) {
        logger.error('Failed to create Google identity', identityError);
        // Rollback: delete the user if identity creation fails
        await supabase.from('users').delete().eq('id', newUser.id);
        throw new BadRequestError('Failed to link Google account');
    }

    const token = generateToken(newUser);
    return { user: newUser, token, isNewUser: true };
}

/**
 * Generate JWT token
 */
export function generateToken(user: User): string {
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
 * Verify Google ID token
 */
async function verifyGoogleToken(idToken: string): Promise<any> {
    if (!googleClient) {
        logger.warn('Google Client ID not configured, skipping token verification');
        // In development, you might want to decode the token without verification
        // For production, this should throw an error
        throw new BadRequestError('Google authentication not configured');
    }

    try {
        const ticket = await googleClient.verifyIdToken({
            idToken,
            audience: GOOGLE_CLIENT_ID,
        });

        const payload = ticket.getPayload();
        if (!payload) {
            throw new UnauthorizedError('Invalid Google token payload');
        }

        return {
            sub: payload.sub,
            email: payload.email,
            email_verified: payload.email_verified || false,
            given_name: payload.given_name,
            family_name: payload.family_name,
            name: payload.name,
            picture: payload.picture,
        };
    } catch (error: any) {
        logger.error('Google token verification failed', error);
        throw new UnauthorizedError('Invalid or expired Google token');
    }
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

/**
 * Sign up with email and password
 */
export async function signUpWithEmail(data: EmailSignUpData): Promise<AuthResult> {
    const { email, password, first_name, last_name, gender } = data;

    // Check if email already exists
    const { data: existingUser } = await supabase
        .from('users')
        .select('id')
        .eq('email', email.toLowerCase())
        .is('deleted_at', null)
        .single();

    if (existingUser) {
        throw new BadRequestError('Email already registered');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Create user
    const { data: newUser, error } = await supabase
        .from('users')
        .insert({
            first_name,
            last_name,
            email: email.toLowerCase(),
            password_hash: passwordHash,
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

    // Create auth identity for email
    await supabase.from('user_auth_identities').insert({
        user_id: newUser.id,
        provider: 'EMAIL',
        provider_subject: email.toLowerCase()
    });

    // Generate JWT
    const token = generateToken(newUser);

    logger.info(`New user created via email: ${email}`);

    return { user: newUser, token, isNewUser: true };
}

/**
 * Login with email and password
 */
export async function loginWithEmail(data: EmailLoginData): Promise<AuthResult> {
    const { email, password } = data;

    // Find user by email
    const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('email', email.toLowerCase())
        .is('deleted_at', null)
        .single();

    if (error || !user) {
        throw new UnauthorizedError('Invalid email or password');
    }

    // Check if user has a password (they might have signed up with social auth)
    if (!user.password_hash) {
        throw new BadRequestError('Please sign in with the method you used to create your account');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
        throw new UnauthorizedError('Invalid email or password');
    }

    // Generate JWT
    const token = generateToken(user);

    logger.info(`User logged in via email: ${email}`);

    return { user, token, isNewUser: false };
}

// ============================================
// Club Owner Invite Acceptance
// ============================================

interface InviteValidationResult {
    valid: boolean;
    club?: {
        id: string;
        name: string;
        city: string;
        country: string;
    };
    owner_email?: string;
    expired?: boolean;
}

/**
 * Validate a club owner invite token
 */
export async function validateInviteToken(token: string): Promise<InviteValidationResult> {
    const { data: club, error } = await supabase
        .from('clubs')
        .select('id, name, city, country, invited_email, invite_token_expires_at, invite_accepted_at')
        .eq('invite_token', token)
        .single();

    if (error || !club) {
        return { valid: false };
    }

    // Check if already accepted
    if (club.invite_accepted_at) {
        return { valid: false };
    }

    // Check if expired
    if (club.invite_token_expires_at) {
        const expiresAt = new Date(club.invite_token_expires_at);
        if (expiresAt < new Date()) {
            return {
                valid: false,
                expired: true,
                club: {
                    id: club.id,
                    name: club.name,
                    city: club.city,
                    country: club.country
                },
                owner_email: club.invited_email || undefined
            };
        }
    }

    return {
        valid: true,
        club: {
            id: club.id,
            name: club.name,
            city: club.city,
            country: club.country
        },
        owner_email: club.invited_email || undefined
    };
}

interface AcceptInviteData {
    token: string;
    password: string;
    first_name: string;
    last_name: string;
    gender: Gender;
    phone_number?: string;
}

/**
 * Accept a club owner invite and set up their account
 */
export async function acceptInvite(data: AcceptInviteData): Promise<AuthResult> {
    const { token, password, first_name, last_name, gender, phone_number } = data;

    // Validate token
    const { data: club, error: clubError } = await supabase
        .from('clubs')
        .select('*, users!clubs_owner_user_id_fkey(id, email)')
        .eq('invite_token', token)
        .single();

    if (clubError || !club) {
        throw new BadRequestError('Invalid invite token');
    }

    if (club.invite_accepted_at) {
        throw new BadRequestError('This invite has already been accepted');
    }

    if (club.invite_token_expires_at) {
        const expiresAt = new Date(club.invite_token_expires_at);
        if (expiresAt < new Date()) {
            throw new BadRequestError('This invite has expired. Please contact PadelTime to get a new one.');
        }
    }

    const ownerUserId = club.owner_user_id;

    // Hash password
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Update the placeholder user with real data
    const updateData: any = {
        first_name,
        last_name,
        gender,
        password_hash: passwordHash,
        phone_verified_at: phone_number ? new Date().toISOString() : null
    };

    if (phone_number) {
        // Check if phone is already used
        const { data: existingPhone } = await supabase
            .from('users')
            .select('id')
            .eq('phone_number', phone_number)
            .neq('id', ownerUserId)
            .is('deleted_at', null)
            .single();

        if (existingPhone) {
            throw new BadRequestError('Phone number is already registered to another account');
        }

        updateData.phone_number = phone_number;
    }

    const { data: updatedUser, error: userError } = await supabase
        .from('users')
        .update(updateData)
        .eq('id', ownerUserId)
        .select()
        .single();

    if (userError || !updatedUser) {
        logger.error('Failed to update user during invite acceptance', userError);
        throw new BadRequestError('Failed to set up your account');
    }

    // Create auth identity for email
    await supabase.from('user_auth_identities').insert({
        user_id: ownerUserId,
        provider: 'EMAIL',
        provider_subject: updatedUser.email.toLowerCase()
    });

    // If phone provided, create phone identity too
    if (phone_number) {
        await supabase.from('user_auth_identities').insert({
            user_id: ownerUserId,
            provider: 'PHONE',
            provider_subject: phone_number
        });
    }

    // Mark invite as accepted (but setup not yet complete)
    await supabase
        .from('clubs')
        .update({
            invite_accepted_at: new Date().toISOString(),
            invite_token: null // Clear token for security
        })
        .eq('id', club.id);

    // Generate JWT
    const jwtToken = generateToken(updatedUser);

    logger.info(`Club owner ${updatedUser.email} accepted invite for club ${club.name}`);

    return {
        user: updatedUser,
        token: jwtToken,
        isNewUser: true
    };
}

/**
 * Verify phone and link to existing user account
 */
export async function verifyAndLinkPhone(
    userId: string,
    phoneNumber: string,
    code: string
): Promise<User> {
    // Verify OTP
    const storedOTP = otpStore.get(phoneNumber);
    if (!storedOTP) {
        throw new UnauthorizedError('Invalid or expired verification code');
    }

    if (storedOTP.code !== code) {
        throw new UnauthorizedError('Invalid verification code');
    }

    if (Date.now() > storedOTP.expiresAt) {
        otpStore.delete(phoneNumber);
        throw new UnauthorizedError('Verification code expired');
    }

    // Clear OTP
    otpStore.delete(phoneNumber);

    // Check if phone is already used by another user
    const { data: existingUser } = await supabase
        .from('users')
        .select('id')
        .eq('phone_number', phoneNumber)
        .is('deleted_at', null)
        .neq('id', userId)
        .single();

    if (existingUser) {
        throw new BadRequestError('Phone number is already linked to another account');
    }

    // Update user with phone number
    const { data: updatedUser, error } = await supabase
        .from('users')
        .update({
            phone_number: phoneNumber,
            phone_verified_at: new Date().toISOString()
        })
        .eq('id', userId)
        .select()
        .single();

    if (error || !updatedUser) {
        logger.error('Failed to link phone number', error);
        throw new BadRequestError('Failed to link phone number');
    }

    // Create auth identity for phone
    await supabase.from('user_auth_identities').insert({
        user_id: userId,
        provider: 'PHONE',
        provider_subject: phoneNumber
    });

    logger.info(`Phone verified and linked for user: ${userId}`);

    return updatedUser;
}
