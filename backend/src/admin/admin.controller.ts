import { Router, Response } from 'express';
import { z } from 'zod';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { requireAdmin } from '../middleware/club-access.middleware';
import { BadRequestError } from '../utils/errors';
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
router.get('/users', async (req: AuthRequest, res: Response) => {
    const params = listUsersSchema.parse(req.query);
    const result = await adminService.getAllUsers(params);
    res.json(result);
});

/**
 * GET /admin/users/:id
 * Get user details
 */
router.get('/users/:id', async (req: AuthRequest, res: Response) => {
    const user = await adminService.getUserById(req.params.id);
    res.json(user);
});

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
router.patch('/users/:id', async (req: AuthRequest, res: Response) => {
    try {
        const data = updateUserSchema.parse(req.body);
        const user = await adminService.updateUser(req.params.id, data, req.userId!);
        res.json(user);
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw new BadRequestError(error.errors[0].message);
        }
        throw error;
    }
});

/**
 * DELETE /admin/users/:id
 * Soft delete user
 */
router.delete('/users/:id', async (req: AuthRequest, res: Response) => {
    await adminService.deleteUser(req.params.id, req.userId!);
    res.status(204).send();
});

// ============================================
// Club Management
// ============================================

const listClubsSchema = z.object({
    limit: z.string().optional().transform(val => val ? parseInt(val, 10) : 50),
    offset: z.string().optional().transform(val => val ? parseInt(val, 10) : 0),
    city: z.string().optional(),
    search: z.string().optional()
});

/**
 * GET /admin/clubs
 * List all clubs
 */
router.get('/clubs', async (req: AuthRequest, res: Response) => {
    const params = listClubsSchema.parse(req.query);
    const result = await adminService.getAllClubs(params);
    res.json(result);
});

/**
 * GET /admin/clubs/:id
 * Get club details
 */
router.get('/clubs/:id', async (req: AuthRequest, res: Response) => {
    const club = await adminService.getClubById(req.params.id);
    res.json(club);
});

const updateClubSchema = z.object({
    name: z.string().min(1).max(200).optional(),
    is_active: z.boolean().optional(),
    owner_user_id: z.string().uuid().optional()
});

/**
 * PATCH /admin/clubs/:id
 * Update any club
 */
router.patch('/clubs/:id', async (req: AuthRequest, res: Response) => {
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
});

// ============================================
// Platform Stats
// ============================================

/**
 * GET /admin/stats
 * Get platform-wide statistics
 */
router.get('/stats', async (req: AuthRequest, res: Response) => {
    const stats = await adminService.getPlatformStats();
    res.json(stats);
});

// ============================================
// Impersonation
// ============================================

/**
 * POST /admin/impersonate/:userId
 * Get a token to act as another user
 */
router.post('/impersonate/:userId', async (req: AuthRequest, res: Response) => {
    const result = await adminService.impersonateUser(req.params.userId, req.userId!);
    res.json(result);
});

// ============================================
// Club Invitations
// ============================================

const inviteClubSchema = z.object({
    name: z.string().min(1).max(200),
    address: z.string().min(1).max(500),
    city: z.string().min(1).max(100),
    country: z.string().min(1).max(100),
    postal_code: z.string().max(20).optional(),
    timezone: z.string().min(1),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    invited_email: z.string().email(),
    courts_count: z.number().int().min(1).max(20).optional(),
    phone: z.string().max(30).optional()
});

/**
 * POST /admin/clubs/invite
 * Create a partial club and generate an invite link for the owner
 */
router.post('/clubs/invite', async (req: AuthRequest, res: Response) => {
    try {
        const data = inviteClubSchema.parse(req.body);
        const result = await adminService.inviteClub(data, req.userId!);
        res.status(201).json(result);
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw new BadRequestError(error.errors[0].message);
        }
        throw error;
    }
});

/**
 * GET /admin/clubs/pending
 * Get all clubs with pending setup (invites not yet completed)
 */
router.get('/clubs/pending', async (req: AuthRequest, res: Response) => {
    const result = await adminService.getPendingInvites();
    res.json(result);
});

/**
 * POST /admin/clubs/:clubId/resend-invite
 * Resend invite with a new token
 */
router.post('/clubs/:clubId/resend-invite', async (req: AuthRequest, res: Response) => {
    const result = await adminService.resendInvite(req.params.clubId, req.userId!);
    res.json(result);
});

// Error handling wrapper
router.use((err: any, _req: AuthRequest, _res: Response, next: any) => {
    logger.error('Admin error:', err);
    next(err);
});

export default router;
