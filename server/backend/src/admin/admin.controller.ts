import { Router, Response } from 'express';
import { z } from 'zod';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { requireAdmin } from '../middleware/club-access.middleware';
import { BadRequestError, asyncHandler } from '../utils/errors';
import { sanitizeUser, sanitizeUsers } from '../utils/sanitize';
import { logger } from '../utils/logger';
import * as adminService from './admin.service';

const router = Router();

// All admin routes require authentication and ADMIN role
router.use(authenticate);
router.use(requireAdmin);

// ============================================
// User Management
// ============================================

const listUsersSchema = z.object({
    limit: z.string().optional().transform(val => val ? parseInt(val, 10) : 50),
    offset: z.string().optional().transform(val => val ? parseInt(val, 10) : 0),
    role: z.enum(['USER', 'CLUB_OWNER', 'ADMIN']).optional(),
    search: z.string().optional()
});

/**
 * GET /admin/users
 * List all users
 */
router.get('/users', asyncHandler(async (req: AuthRequest, res: Response) => {
    const params = listUsersSchema.parse(req.query);
    const result = await adminService.getAllUsers(params);
    res.json({ ...result, users: sanitizeUsers(result.users) });
}));

/**
 * GET /admin/users/:id
 * Get user details
 */
router.get('/users/:id', asyncHandler(async (req: AuthRequest, res: Response) => {
    const user = await adminService.getUserById(req.params.id);
    res.json(sanitizeUser(user));
}));

const updateUserSchema = z.object({
    first_name: z.string().min(1).max(100).optional(),
    last_name: z.string().min(1).max(100).optional(),
    email: z.string().email().optional().nullable(),
    role: z.enum(['USER', 'CLUB_OWNER', 'ADMIN']).optional(),
    level: z.number().int().min(1).max(10).optional(),
    points: z.number().int().min(0).optional(),
    trust_score: z.number().min(0).max(10).optional()
});

/**
 * PATCH /admin/users/:id
 * Update any user
 */
router.patch('/users/:id', asyncHandler(async (req: AuthRequest, res: Response) => {
    try {
        const data = updateUserSchema.parse(req.body);
        const user = await adminService.updateUser(req.params.id, data, req.userId!);
        res.json(sanitizeUser(user));
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw new BadRequestError(error.errors[0].message);
        }
        throw error;
    }
}));

/**
 * DELETE /admin/users/:id
 * Soft delete user
 */
router.delete('/users/:id', asyncHandler(async (req: AuthRequest, res: Response) => {
    await adminService.deleteUser(req.params.id, req.userId!);
    res.status(204).send();
}));

// ============================================
// Club Management
// ============================================

const listClubsSchema = z.object({
    limit: z.string().optional().transform(val => val ? parseInt(val, 10) : 50),
    offset: z.string().optional().transform(val => val ? parseInt(val, 10) : 0),
    city: z.string().optional(),
    search: z.string().optional()
});

const updateClubSchema = z.object({
    name: z.string().min(1).max(200).optional(),
    is_active: z.boolean().optional(),
    owner_user_id: z.string().uuid().optional()
});

const inviteClubOwnerSchema = z.object({
    email: z.string().email()
});

/**
 * GET /admin/clubs
 * List all clubs
 */
router.get('/clubs', asyncHandler(async (req: AuthRequest, res: Response) => {
    const params = listClubsSchema.parse(req.query);
    const result = await adminService.getAllClubs(params);
    res.json(result);
}));

/**
 * GET /admin/clubs/pending
 * Get all clubs with pending setup (invites not yet completed)
 * NOTE: Must be defined BEFORE /clubs/:id to avoid matching "pending" as an ID
 */
router.get('/clubs/pending', asyncHandler(async (req: AuthRequest, res: Response) => {
    const result = await adminService.getPendingInvites();
    res.json(result);
}));

/**
 * POST /admin/clubs/invite
 * Create an invite for a new club owner (email only)
 * Owner fills in club details during onboarding
 * NOTE: Must be defined BEFORE /clubs/:id to avoid matching "invite" as an ID
 */
router.post('/clubs/invite', asyncHandler(async (req: AuthRequest, res: Response) => {
    try {
        const data = inviteClubOwnerSchema.parse(req.body);
        const result = await adminService.inviteClubOwner(data, req.userId!);
        res.status(201).json(result);
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw new BadRequestError(error.errors[0].message);
        }
        throw error;
    }
}));

/**
 * GET /admin/clubs/:id
 * Get club details
 */
router.get('/clubs/:id', asyncHandler(async (req: AuthRequest, res: Response) => {
    const club = await adminService.getClubById(req.params.id);
    res.json(club);
}));

/**
 * PATCH /admin/clubs/:id
 * Update any club
 */
router.patch('/clubs/:id', asyncHandler(async (req: AuthRequest, res: Response) => {
    try {
        const data = updateClubSchema.parse(req.body);
        const club = await adminService.updateClub(req.params.id, data, req.userId!);
        res.json(club);
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw new BadRequestError(error.errors[0].message);
        }
        throw error;
    }
}));

/**
 * POST /admin/invites/:userId/resend
 * Resend invite with a new token
 */
router.post('/invites/:userId/resend', asyncHandler(async (req: AuthRequest, res: Response) => {
    const result = await adminService.resendInvite(req.params.userId, req.userId!);
    res.json(result);
}));

/**
 * DELETE /admin/invites/:userId
 * Cancel a pending club owner invite
 */
router.delete('/invites/:userId', asyncHandler(async (req: AuthRequest, res: Response) => {
    await adminService.cancelInvite(req.params.userId, req.userId!);
    res.status(204).send();
}));

// ============================================
// Platform Stats
// ============================================

/**
 * GET /admin/stats
 * Get platform-wide statistics
 */
router.get('/stats', asyncHandler(async (req: AuthRequest, res: Response) => {
    const stats = await adminService.getPlatformStats();
    res.json(stats);
}));

// ============================================
// Impersonation
// ============================================

/**
 * POST /admin/impersonate/:userId
 * Get a token to act as another user
 */
router.post('/impersonate/:userId', asyncHandler(async (req: AuthRequest, res: Response) => {
    const result = await adminService.impersonateUser(req.params.userId, req.userId!);
    res.json({ ...result, user: sanitizeUser(result.user) });
}));

// Error handling wrapper
router.use((err: any, _req: AuthRequest, _res: Response, next: any) => {
    logger.error('Admin error:', err);
    next(err);
});

export default router;
