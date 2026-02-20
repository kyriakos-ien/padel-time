import { Router, Response } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { asyncHandler } from '../utils/errors';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { sanitizeUser } from '../utils/sanitize';
import * as authService from './auth.service';
import * as clubOwnerService from '../club-owner/club-owner.service';

const router = Router();

// Rate limiters — protect against brute-force and abuse
const strictLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10,                   // 10 attempts per window
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { message: 'Too many attempts. Please try again in 15 minutes.', statusCode: 429 } },
});

const moderateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { message: 'Too many requests. Please try again later.', statusCode: 429 } },
});

// Validation schemas
const phoneStartSchema = z.object({
    phone_number: z.string().min(10).max(15)
});

const phoneVerifySchema = z.object({
    phone_number: z.string().min(10).max(15),
    code: z.string().length(6),
    first_name: z.string().min(1).max(100),
    last_name: z.string().min(1).max(100),
    gender: z.enum(['MALE', 'FEMALE'])
});

const appleSignInSchema = z.object({
    id_token: z.string(),
    first_name: z.string().optional(),
    last_name: z.string().optional(),
    gender: z.enum(['MALE', 'FEMALE']).optional()
});

const googleSignInSchema = z.object({
    id_token: z.string(),
    gender: z.enum(['MALE', 'FEMALE']).optional()
});

/**
 * POST /auth/phone/start
 * Initiate phone verification by sending OTP
 */
router.post('/phone/start', moderateLimiter, asyncHandler(async (req, res) => {
    const { phone_number } = phoneStartSchema.parse(req.body);

    await authService.sendPhoneOTP(phone_number);

    res.json({
        success: true,
        message: 'OTP sent successfully'
    });
}));

/**
 * POST /auth/phone/verify
 * Verify OTP and create/login user
 */
router.post('/phone/verify', strictLimiter, asyncHandler(async (req, res) => {
    const data = phoneVerifySchema.parse(req.body);

    const result = await authService.verifyPhoneOTP(data);

    res.json({
        success: true,
        user: sanitizeUser(result.user),
        token: result.token,
        is_new_user: result.isNewUser
    });
}));

/**
 * POST /auth/apple
 * Sign in with Apple
 */
router.post('/apple', strictLimiter, asyncHandler(async (req, res) => {
    const data = appleSignInSchema.parse(req.body);

    const result = await authService.signInWithApple(data);

    res.json({
        success: true,
        user: result.user ? sanitizeUser(result.user) : null,
        token: result.token,
        is_new_user: result.isNewUser,
        requires_phone: result.requiresPhone
    });
}));

/**
 * POST /auth/google
 * Sign in with Google
 */
router.post('/google', strictLimiter, asyncHandler(async (req, res) => {
    const data = googleSignInSchema.parse(req.body);

    const result = await authService.signInWithGoogle(data);

    res.json({
        success: true,
        user: result.user ? sanitizeUser(result.user) : null,
        token: result.token || null,
        is_new_user: result.isNewUser,
        requires_phone: result.requiresPhone
    });
}));

const completeAppleSignUpSchema = z.object({
    apple_id_token: z.string(),
    phone_number: z.string().min(10).max(15),
    otp_code: z.string().length(6),
    first_name: z.string().min(1).max(100),
    last_name: z.string().min(1).max(100),
    gender: z.enum(['MALE', 'FEMALE'])
});

/**
 * POST /auth/apple/complete
 * Complete Apple sign up after phone verification
 */
router.post('/apple/complete', strictLimiter, asyncHandler(async (req, res) => {
    const data = completeAppleSignUpSchema.parse(req.body);

    const result = await authService.completeAppleSignUp(data);

    res.json({
        success: true,
        user: sanitizeUser(result.user),
        token: result.token,
        is_new_user: result.isNewUser
    });
}));

const completeGoogleSignUpSchema = z.object({
    google_id_token: z.string(),
    phone_number: z.string().min(10).max(15),
    otp_code: z.string().length(6),
    first_name: z.string().min(1).max(100),
    last_name: z.string().min(1).max(100),
    gender: z.enum(['MALE', 'FEMALE'])
});

const emailSignUpSchema = z.object({
    email: z.string().email(),
    password: z.string().min(8).max(128),
    first_name: z.string().min(1).max(100),
    last_name: z.string().min(1).max(100),
    gender: z.enum(['MALE', 'FEMALE'])
});

const emailLoginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1).max(128)
});

/**
 * POST /auth/google/complete
 * Complete Google sign up after phone verification
 */
router.post('/google/complete', strictLimiter, asyncHandler(async (req, res) => {
    const data = completeGoogleSignUpSchema.parse(req.body);

    const result = await authService.completeGoogleSignUp(data);

    res.json({
        success: true,
        user: sanitizeUser(result.user),
        token: result.token,
        is_new_user: result.isNewUser
    });
}));

/**
 * POST /auth/email/signup
 * Sign up with email and password
 */
router.post('/email/signup', moderateLimiter, asyncHandler(async (req, res) => {
    const data = emailSignUpSchema.parse(req.body);

    const result = await authService.signUpWithEmail(data);

    res.json({
        success: true,
        user: sanitizeUser(result.user),
        token: result.token,
        is_new_user: result.isNewUser
    });
}));

/**
 * POST /auth/email/login
 * Login with email and password
 */
router.post('/email/login', strictLimiter, asyncHandler(async (req, res) => {
    const data = emailLoginSchema.parse(req.body);

    const result = await authService.loginWithEmail(data);

    res.json({
        success: true,
        user: sanitizeUser(result.user),
        token: result.token,
        is_new_user: result.isNewUser
    });
}));

const phoneLinkSchema = z.object({
    phone_number: z.string().min(10).max(15),
    code: z.string().length(6)
});

/**
 * POST /auth/phone/link
 * Verify phone and link to existing authenticated user
 * Requires authentication
 */
router.post('/phone/link', authenticate, asyncHandler(async (req: AuthRequest, res: Response) => {
    const { phone_number, code } = phoneLinkSchema.parse(req.body);

    const user = await authService.verifyAndLinkPhone(req.userId!, phone_number, code);

    res.json({
        success: true,
        user: sanitizeUser(user),
        message: 'Phone number verified and linked successfully'
    });
}));

// ============================================
// Club Owner Invite Endpoints
// ============================================

/**
 * GET /auth/invite/:token
 * Validate an invite token (public endpoint)
 */
router.get('/invite/:token', asyncHandler(async (req, res) => {
    const result = await authService.validateInviteToken(req.params.token);

    res.json(result);
}));

const acceptInviteSchema = z.object({
    token: z.string().uuid(),
    password: z.string().min(8).max(128),
    first_name: z.string().min(1).max(100),
    last_name: z.string().min(1).max(100),
    gender: z.enum(['MALE', 'FEMALE']),
    phone_number: z.string().min(10).max(15).optional()
});

/**
 * POST /auth/invite/accept
 * Accept an invite and set up club owner account (public endpoint)
 */
router.post('/invite/accept', strictLimiter, asyncHandler(async (req, res) => {
    const data = acceptInviteSchema.parse(req.body);

    const result = await authService.acceptInvite(data);

    res.json({
        success: true,
        user: sanitizeUser(result.user),
        token: result.token,
        message: 'Account created successfully. Please complete your club setup.'
    });
}));

// ============================================
// Staff Invite Endpoints (Public)
// ============================================

/**
 * GET /auth/staff-invite/:token
 * Validate a staff invite token (public endpoint)
 */
router.get('/staff-invite/:token', asyncHandler(async (req, res) => {
    const result = await clubOwnerService.validateStaffInviteToken(req.params.token);
    res.json(result);
}));

const acceptStaffInviteSchema = z.object({
    token: z.string().uuid(),
    password: z.string().min(8).max(128).optional(),
    first_name: z.string().min(1).max(100).optional(),
    last_name: z.string().min(1).max(100).optional(),
}).refine(data => {
    // password, first_name, last_name are required together (for new users)
    // or all absent (for existing users). The PG function enforces this too,
    // but we validate early for a better error message.
    const hasPassword = !!data.password;
    const hasName = !!data.first_name && !!data.last_name;
    if (hasPassword !== hasName) {
        return false;
    }
    return true;
}, { message: 'Password, first name, and last name must all be provided for new accounts' });

/**
 * POST /auth/staff-invite/accept
 * Accept a staff invite (public endpoint)
 */
router.post('/staff-invite/accept', strictLimiter, asyncHandler(async (req, res) => {
    const data = acceptStaffInviteSchema.parse(req.body);

    const result = await clubOwnerService.acceptStaffInvite(data);

    res.json({
        success: true,
        user: sanitizeUser(result.user),
        token: result.token,
        club: result.club,
        isNewUser: result.isNewUser,
        message: result.isNewUser
            ? 'Account created successfully. You now have staff access.'
            : 'You now have staff access to this club.'
    });
}));

export default router;
