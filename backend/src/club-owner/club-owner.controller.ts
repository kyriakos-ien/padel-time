import { Router, Response } from 'express';
import { z } from 'zod';
import { authenticate, requireRole, AuthRequest } from '../middleware/auth.middleware';
import { BadRequestError } from '../utils/errors';
import { logger } from '../utils/logger';
import * as clubOwnerService from './club-owner.service';

const router = Router();

// All routes require authentication and CLUB_OWNER role
router.use(authenticate);
router.use(requireRole('CLUB_OWNER', 'ADMIN'));

// ============================================
// Club Management
// ============================================

const createClubSchema = z.object({
    name: z.string().min(1).max(200),
    address: z.string().min(1).max(500),
    city: z.string().min(1).max(100),
    country: z.string().min(1).max(100),
    timezone: z.string().min(1).max(50),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180)
});

/**
 * POST /club-owner/clubs
 * Create a new club
 */
router.post('/clubs', async (req: AuthRequest, res: Response) => {
    try {
        const data = createClubSchema.parse(req.body);
        const club = await clubOwnerService.createClub({
            ownerId: req.userId!,
            ...data
        });
        res.status(201).json(club);
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw new BadRequestError(error.errors[0].message);
        }
        throw error;
    }
});

/**
 * GET /club-owner/clubs
 * Get all clubs owned by the authenticated user
 */
router.get('/clubs', async (req: AuthRequest, res: Response) => {
    const clubs = await clubOwnerService.getOwnerClubs(req.userId!);
    res.json(clubs);
});

/**
 * GET /club-owner/clubs/:clubId
 * Get a specific club
 */
router.get('/clubs/:clubId', async (req: AuthRequest, res: Response) => {
    const club = await clubOwnerService.getClubById(req.params.clubId, req.userId!);
    res.json(club);
});

const updateClubSchema = z.object({
    name: z.string().min(1).max(200).optional(),
    address: z.string().min(1).max(500).optional(),
    city: z.string().min(1).max(100).optional(),
    country: z.string().min(1).max(100).optional(),
    timezone: z.string().min(1).max(50).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    is_active: z.boolean().optional()
});

/**
 * PATCH /club-owner/clubs/:clubId
 * Update a club
 */
router.patch('/clubs/:clubId', async (req: AuthRequest, res: Response) => {
    try {
        const data = updateClubSchema.parse(req.body);
        const club = await clubOwnerService.updateClub(
            req.params.clubId,
            req.userId!,
            data
        );
        res.json(club);
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw new BadRequestError(error.errors[0].message);
        }
        throw error;
    }
});

// ============================================
// Court Management
// ============================================

const createCourtSchema = z.object({
    name: z.string().min(1).max(100),
    type: z.enum(['INDOOR', 'OUTDOOR'])
});

/**
 * POST /club-owner/clubs/:clubId/courts
 * Create a new court
 */
router.post('/clubs/:clubId/courts', async (req: AuthRequest, res: Response) => {
    try {
        const data = createCourtSchema.parse(req.body);
        const court = await clubOwnerService.createCourt({
            clubId: req.params.clubId,
            ownerId: req.userId!,
            ...data
        });
        res.status(201).json(court);
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw new BadRequestError(error.errors[0].message);
        }
        throw error;
    }
});

/**
 * GET /club-owner/clubs/:clubId/courts
 * Get all courts for a club
 */
router.get('/clubs/:clubId/courts', async (req: AuthRequest, res: Response) => {
    const courts = await clubOwnerService.getClubCourts(req.params.clubId, req.userId!);
    res.json(courts);
});

const updateCourtSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    type: z.enum(['INDOOR', 'OUTDOOR']).optional(),
    is_active: z.boolean().optional()
});

/**
 * PATCH /club-owner/courts/:courtId
 * Update a court
 */
router.patch('/courts/:courtId', async (req: AuthRequest, res: Response) => {
    try {
        const data = updateCourtSchema.parse(req.body);
        const court = await clubOwnerService.updateCourt(
            req.params.courtId,
            req.userId!,
            data
        );
        res.json(court);
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw new BadRequestError(error.errors[0].message);
        }
        throw error;
    }
});

/**
 * DELETE /club-owner/courts/:courtId
 * Delete (deactivate) a court
 */
router.delete('/courts/:courtId', async (req: AuthRequest, res: Response) => {
    await clubOwnerService.deleteCourt(req.params.courtId, req.userId!);
    res.status(204).send();
});

// ============================================
// Open Hours Management
// ============================================

const setOpenHoursSchema = z.object({
    hours: z.array(z.object({
        weekday: z.number().min(0).max(6),
        open_time: z.string().regex(/^\d{2}:\d{2}:\d{2}$/),
        close_time: z.string().regex(/^\d{2}:\d{2}:\d{2}$/)
    }))
});

/**
 * PUT /club-owner/clubs/:clubId/hours
 * Set club open hours (replaces all existing)
 */
router.put('/clubs/:clubId/hours', async (req: AuthRequest, res: Response) => {
    try {
        const data = setOpenHoursSchema.parse(req.body);
        const hours = await clubOwnerService.setClubOpenHours({
            clubId: req.params.clubId,
            ownerId: req.userId!,
            hours: data.hours
        });
        res.json(hours);
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw new BadRequestError(error.errors[0].message);
        }
        throw error;
    }
});

/**
 * GET /club-owner/clubs/:clubId/hours
 * Get club open hours
 */
router.get('/clubs/:clubId/hours', async (req: AuthRequest, res: Response) => {
    const hours = await clubOwnerService.getClubOpenHours(req.params.clubId, req.userId!);
    res.json(hours);
});

// ============================================
// Pricing Rules Management
// ============================================

const createPricingRuleSchema = z.object({
    court_id: z.string().uuid().optional(),
    weekday: z.number().min(0).max(6).optional(),
    start_time: z.string().regex(/^\d{2}:\d{2}:\d{2}$/),
    end_time: z.string().regex(/^\d{2}:\d{2}:\d{2}$/),
    price_total: z.number().min(0), // in cents
    currency: z.string().length(3).default('EUR')
});

/**
 * POST /club-owner/clubs/:clubId/pricing
 * Create a pricing rule
 */
router.post('/clubs/:clubId/pricing', async (req: AuthRequest, res: Response) => {
    try {
        const data = createPricingRuleSchema.parse(req.body);
        const rule = await clubOwnerService.createPricingRule({
            clubId: req.params.clubId,
            ownerId: req.userId!,
            courtId: data.court_id,
            weekday: data.weekday,
            start_time: data.start_time,
            end_time: data.end_time,
            price_total: data.price_total,
            currency: data.currency
        });
        res.status(201).json(rule);
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw new BadRequestError(error.errors[0].message);
        }
        throw error;
    }
});

/**
 * GET /club-owner/clubs/:clubId/pricing
 * Get all pricing rules for a club
 */
router.get('/clubs/:clubId/pricing', async (req: AuthRequest, res: Response) => {
    const rules = await clubOwnerService.getClubPricingRules(req.params.clubId, req.userId!);
    res.json(rules);
});

/**
 * DELETE /club-owner/pricing/:ruleId
 * Delete a pricing rule
 */
router.delete('/pricing/:ruleId', async (req: AuthRequest, res: Response) => {
    await clubOwnerService.deletePricingRule(req.params.ruleId, req.userId!);
    res.status(204).send();
});

// ============================================
// Bookings & Revenue
// ============================================

/**
 * GET /club-owner/clubs/:clubId/bookings
 * Get bookings for a club
 */
router.get('/clubs/:clubId/bookings', async (req: AuthRequest, res: Response) => {
    const { from, to, status } = req.query;
    const bookings = await clubOwnerService.getClubBookings(
        req.params.clubId,
        req.userId!,
        {
            from: from as string,
            to: to as string,
            status: status as string
        }
    );
    res.json(bookings);
});

/**
 * GET /club-owner/clubs/:clubId/revenue
 * Get revenue stats for a club
 */
router.get('/clubs/:clubId/revenue', async (req: AuthRequest, res: Response) => {
    const { from, to } = req.query;
    const stats = await clubOwnerService.getClubRevenue(
        req.params.clubId,
        req.userId!,
        {
            from: from as string,
            to: to as string
        }
    );
    res.json(stats);
});

/**
 * GET /club-owner/clubs/:clubId/payouts
 * Get payout history for a club
 */
router.get('/clubs/:clubId/payouts', async (req: AuthRequest, res: Response) => {
    const payouts = await clubOwnerService.getClubPayouts(req.params.clubId, req.userId!);
    res.json(payouts);
});

// Error handling wrapper
router.use((err: any, _req: AuthRequest, _res: Response, next: any) => {
    logger.error('Club owner error:', err);
    next(err);
});

export default router;
