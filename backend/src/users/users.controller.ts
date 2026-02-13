import { Router, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/errors';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { sanitizeUser } from '../utils/sanitize';
import * as userService from './users.service';

const router = Router();

// All user routes require authentication
router.use(authenticate);

const updateProfileSchema = z.object({
    first_name: z.string().min(1).max(100).optional(),
    last_name: z.string().min(1).max(100).optional(),
    email: z.string().email().optional().nullable(),
    level: z.number().int().min(1).max(10).optional(),
    date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional().nullable(),
    avatar_url: z.string().url().max(2048).optional().nullable(),
    strong_hand: z.enum(['LEFT', 'RIGHT']).optional().nullable(),
    preferred_court_side: z.enum(['LEFT', 'RIGHT']).optional().nullable(),
    preferred_time_of_day: z.enum(['MORNING', 'AFTERNOON', 'EVENING']).optional().nullable()
});

const leaderboardQuerySchema = z.object({
    limit: z.string().optional().transform(val => val ? parseInt(val, 10) : 50),
    offset: z.string().optional().transform(val => val ? parseInt(val, 10) : 0),
    city: z.string().optional()
});

/**
 * GET /users/me
 * Get current user's profile
 */
router.get('/me', asyncHandler(async (req: AuthRequest, res: Response) => {
    const user = await userService.getProfile(req.userId!);

    res.json(sanitizeUser(user));
}));

/**
 * PATCH /users/me
 * Update user profile
 */
router.patch('/me', asyncHandler(async (req: AuthRequest, res: Response) => {
    const data = updateProfileSchema.parse(req.body);
    const user = await userService.updateProfile(req.userId!, data);

    res.json(sanitizeUser(user));
}));

/**
 * GET /users/me/stats
 * Get user statistics
 */
router.get('/me/stats', asyncHandler(async (req: AuthRequest, res: Response) => {
    const stats = await userService.getStats(req.userId!);

    res.json(stats);
}));

/**
 * GET /users/me/friends
 * Get user's friends (placeholder - returns empty array)
 */
router.get('/me/friends', asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({
        success: true,
        data: []
    });
}));

/**
 * GET /users/leaderboard
 * Get leaderboard
 */
router.get('/leaderboard', asyncHandler(async (req: AuthRequest, res: Response) => {
    const params = leaderboardQuerySchema.parse(req.query);
    const leaderboard = await userService.getLeaderboard(
        params.limit,
        params.offset,
        params.city
    );

    res.json(leaderboard);
}));

/**
 * GET /users/:id
 * Get another user's public profile
 */
router.get('/:id', asyncHandler(async (req: AuthRequest, res: Response) => {
    const userId = req.params.id;
    const user = await userService.getUserProfile(userId);

    res.json(sanitizeUser(user));
}));

/**
 * DELETE /users/me
 * Soft delete user account
 */
router.delete('/me', asyncHandler(async (req: AuthRequest, res: Response) => {
    await userService.deleteAccount(req.userId!);

    res.json({
        success: true,
        message: 'Account deleted successfully'
    });
}));

/**
 * POST /users/me/friends/:userId
 * Add friend (placeholder - no-op)
 */
router.post('/me/friends/:userId', asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({
        success: true,
        message: 'Friend added'
    });
}));

/**
 * DELETE /users/me/friends/:userId
 * Remove friend (placeholder - no-op)
 */
router.delete('/me/friends/:userId', asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({
        success: true,
        message: 'Friend removed'
    });
}));

export default router;
