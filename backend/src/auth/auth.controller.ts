import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/errors';
import * as authService from './auth.service';

const router = Router();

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
router.post('/phone/start', asyncHandler(async (req, res) => {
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
router.post('/phone/verify', asyncHandler(async (req, res) => {
    const data = phoneVerifySchema.parse(req.body);

    const result = await authService.verifyPhoneOTP(data);

    res.json({
        success: true,
        user: result.user,
        token: result.token,
        is_new_user: result.isNewUser
    });
}));

/**
 * POST /auth/apple
 * Sign in with Apple
 */
router.post('/apple', asyncHandler(async (req, res) => {
    const data = appleSignInSchema.parse(req.body);

    const result = await authService.signInWithApple(data);

    res.json({
        success: true,
        user: result.user,
        token: result.token,
        is_new_user: result.isNewUser,
        requires_phone: result.requiresPhone
    });
}));

/**
 * POST /auth/google
 * Sign in with Google
 */
router.post('/google', asyncHandler(async (req, res) => {
    const data = googleSignInSchema.parse(req.body);

    const result = await authService.signInWithGoogle(data);

    res.json({
        success: true,
        user: result.user,
        token: result.token,
        is_new_user: result.isNewUser,
        requires_phone: result.requiresPhone
    });
}));

export default router;
