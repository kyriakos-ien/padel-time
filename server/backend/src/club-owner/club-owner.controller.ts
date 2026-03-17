import { Router, Response } from 'express';
import { z } from 'zod';
import multer from 'multer';
import { authenticate, requireRole, AuthRequest } from '../middleware/auth.middleware';
import { requireClubAccess, ClubAccessRequest } from '../middleware/club-access.middleware';
import { BadRequestError, asyncHandler } from '../utils/errors';
import { logger } from '../utils/logger';
import * as clubOwnerService from './club-owner.service';
import supabase from '../db/client';

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new BadRequestError('Only image files are allowed') as any, false);
        }
    },
});

const router = Router();

// All routes require authentication
// Role-based access is handled per-route: some routes allow staff (USER role), others require owner
router.use(authenticate);

// ============================================
// Club Management
// ============================================

const slotDurationSchema = z.union([z.literal(60), z.literal(90), z.literal(120)]);

const createClubSchema = z.object({
    name: z.string().min(1).max(200),
    description: z.string().min(1).max(2000),
    address: z.string().min(1).max(500),
    city: z.string().min(1).max(100),
    country: z.string().min(1).max(100),
    postal_code: z.string().min(1).max(20),
    timezone: z.string().min(1).max(50),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    phone: z.string().min(1).max(30),
    email: z.string().email().max(200),
    website: z.string().url().max(500).optional().nullable(),
    facebook_url: z.string().url().max(500).optional().nullable(),
    instagram_url: z.string().url().max(500).optional().nullable(),
    slot_durations: z.array(slotDurationSchema).min(1).optional()
});

/**
 * POST /club-owner/clubs
 * Create a new club (requires CLUB_OWNER or ADMIN role)
 */
router.post('/clubs', requireRole('CLUB_OWNER', 'ADMIN'), asyncHandler(async (req: AuthRequest, res: Response) => {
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
}));

const onboardClubSchema = z.object({
    club: z.object({
        name: z.string().min(1).max(200),
        description: z.string().min(1).max(2000),
        address: z.string().min(1).max(500),
        city: z.string().min(1).max(100),
        country: z.string().min(1).max(100),
        postal_code: z.string().min(1).max(20),
        timezone: z.string().min(1).max(50),
        latitude: z.number().min(-90).max(90).optional(),
        longitude: z.number().min(-180).max(180).optional(),
        phone: z.string().min(1).max(30),
        email: z.string().email().max(200),
        website: z.string().url().max(500).optional().nullable(),
        facebook_url: z.string().url().max(500).optional().nullable(),
        instagram_url: z.string().url().max(500).optional().nullable(),
        slot_durations: z.array(slotDurationSchema).min(1).optional(),
    }),
    hours: z.array(z.object({
        weekday: z.number().min(0).max(6),
        open_time: z.string().regex(/^\d{2}:\d{2}:\d{2}$/),
        close_time: z.string().regex(/^\d{2}:\d{2}:\d{2}$/),
    }).refine(h => h.close_time > h.open_time, { message: 'Close time must be after open time' })),
    courts: z.array(z.object({
        name: z.string().min(1).max(100),
        type: z.enum(['INDOOR', 'OUTDOOR']),
        sport: z.enum(['PADEL', 'TENNIS']).default('PADEL'),
    })).min(1, 'At least one court is required'),
    pricing_rules: z.array(z.object({
        weekday: z.number().min(0).max(6).optional(),
        start_time: z.string().regex(/^\d{2}:\d{2}:\d{2}$/),
        end_time: z.string().regex(/^\d{2}:\d{2}:\d{2}$/),
        price_total: z.number().min(0),
        currency: z.string().length(3).default('EUR'),
    })).min(1, 'At least one pricing rule is required'),
});

/**
 * POST /club-owner/clubs/onboard
 * Atomic club onboarding — creates club + hours + courts + pricing in one transaction.
 * Requires CLUB_OWNER or ADMIN role.
 */
router.post('/clubs/onboard', requireRole('CLUB_OWNER', 'ADMIN'), asyncHandler(async (req: AuthRequest, res: Response) => {
    try {
        const data = onboardClubSchema.parse(req.body);
        const club = await clubOwnerService.onboardClub({
            ownerId: req.userId!,
            ...data,
        });
        res.status(201).json(club);
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw new BadRequestError(error.errors[0].message);
        }
        throw error;
    }
}));

/**
 * GET /club-owner/clubs
 * Get all clubs owned by the authenticated user (+ clubs where user is staff)
 */
router.get('/clubs', asyncHandler(async (req: AuthRequest, res: Response) => {
    const clubs = await clubOwnerService.getUserClubs(req.userId!, req.user?.role === 'ADMIN');
    res.json(clubs);
}));

/**
 * GET /club-owner/clubs/:clubId
 * Get a specific club (owner, staff, or admin)
 */
router.get(
    '/clubs/:clubId',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const club = await clubOwnerService.getClubByIdWithAccess(req.clubId!);
        res.json(club);
    })
);

const updateClubSchema = z.object({
    name: z.string().min(1).max(200).optional(),
    description: z.string().min(1).max(2000).optional(),
    address: z.string().min(1).max(500).optional(),
    city: z.string().min(1).max(100).optional(),
    country: z.string().min(1).max(100).optional(),
    postal_code: z.string().min(1).max(20).optional(),
    timezone: z.string().min(1).max(50).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    phone: z.string().min(1).max(30).optional(),
    email: z.string().email().max(200).optional(),
    website: z.string().url().max(500).optional().nullable(),
    facebook_url: z.string().url().max(500).optional().nullable(),
    instagram_url: z.string().url().max(500).optional().nullable(),
    logo_url: z.string().url().max(500).optional().nullable(),
    banner_url: z.string().url().max(500).optional().nullable(),
    slot_durations: z.array(slotDurationSchema).min(1).optional(),
    is_active: z.boolean().optional()
});

/**
 * PATCH /club-owner/clubs/:clubId
 * Update a club (owner only)
 */
router.patch(
    '/clubs/:clubId',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = updateClubSchema.parse(req.body);
            const club = await clubOwnerService.updateClubWithAccess(req.clubId!, data);
            res.json(club);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

/**
 * POST /club-owner/clubs/:clubId/upload-image
 * Upload a logo or banner image for a club (owner only)
 * Body: multipart form with `image` file and `type` field ('logo' | 'banner')
 */
router.post(
    '/clubs/:clubId/upload-image',
    requireClubAccess('owner_only'),
    upload.single('image'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const imageType = req.body.type;
        if (!imageType || !['logo', 'banner'].includes(imageType)) {
            throw new BadRequestError('type must be "logo" or "banner"');
        }
        if (!req.file) {
            throw new BadRequestError('No image file provided');
        }

        const url = await clubOwnerService.uploadClubImage({
            clubId: req.clubId!,
            imageType: imageType as 'logo' | 'banner',
            buffer: req.file.buffer,
            mimeType: req.file.mimetype,
            originalName: req.file.originalname,
        });

        res.json({ url });
    })
);

// ============================================
// Club Gallery
// ============================================

/**
 * GET /club-owner/clubs/:clubId/gallery
 */
router.get('/clubs/:clubId/gallery', requireClubAccess('staff_allowed'), asyncHandler(async (req: ClubAccessRequest, res: Response) => {
    const images = await clubOwnerService.getClubGallery(req.clubId!);
    res.json(images);
}));

/**
 * POST /club-owner/clubs/:clubId/gallery
 * Upload a gallery image. Body: multipart form with `image` file.
 */
router.post('/clubs/:clubId/gallery', requireClubAccess('staff_allowed'), upload.single('image'), asyncHandler(async (req: ClubAccessRequest, res: Response) => {
    if (!req.file) {
        throw new BadRequestError('No image file provided');
    }

    const image = await clubOwnerService.uploadGalleryImage({
        clubId: req.clubId!,
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
        originalName: req.file.originalname,
    });

    res.status(201).json(image);
}));

/**
 * DELETE /club-owner/clubs/:clubId/gallery/:imageId
 */
router.delete('/clubs/:clubId/gallery/:imageId', requireClubAccess('staff_allowed'), asyncHandler(async (req: ClubAccessRequest, res: Response) => {
    await clubOwnerService.deleteGalleryImage(req.clubId!, req.params.imageId);
    res.json({ success: true });
}));

/**
 * PUT /club-owner/clubs/:clubId/gallery/reorder
 * Body: { image_ids: string[] }
 */
router.put('/clubs/:clubId/gallery/reorder', requireClubAccess('staff_allowed'), asyncHandler(async (req: ClubAccessRequest, res: Response) => {
    const schema = z.object({ image_ids: z.array(z.string().uuid()).min(1) });
    const { image_ids } = schema.parse(req.body);
    await clubOwnerService.reorderGalleryImages(req.clubId!, image_ids);
    res.json({ success: true });
}));

// ============================================
// Court Management
// ============================================

const createCourtSchema = z.object({
    name: z.string().min(1).max(100),
    type: z.enum(['INDOOR', 'OUTDOOR']),
    sport: z.enum(['PADEL', 'TENNIS']).default('PADEL')
});

/**
 * POST /club-owner/clubs/:clubId/courts
 * Create a new court (owner only)
 */
router.post(
    '/clubs/:clubId/courts',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = createCourtSchema.parse(req.body);
            const court = await clubOwnerService.createCourtWithAccess({
                clubId: req.clubId!,
                ...data
            });
            res.status(201).json(court);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

/**
 * GET /club-owner/clubs/:clubId/courts
 * Get all courts for a club (owner or staff)
 */
router.get(
    '/clubs/:clubId/courts',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const courts = await clubOwnerService.getClubCourtsWithAccess(req.clubId!);
        res.json(courts);
    })
);

const updateCourtSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    type: z.enum(['INDOOR', 'OUTDOOR']).optional(),
    is_active: z.boolean().optional()
});

/**
 * PATCH /club-owner/clubs/:clubId/courts/:courtId
 * Update a court (owner only)
 */
router.patch(
    '/clubs/:clubId/courts/:courtId',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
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
    })
);

/**
 * DELETE /club-owner/clubs/:clubId/courts/:courtId
 * Delete (deactivate) a court (owner only)
 */
router.delete(
    '/clubs/:clubId/courts/:courtId',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        await clubOwnerService.deleteCourt(req.params.courtId, req.userId!);
        res.status(204).send();
    })
);

// ============================================
// Open Hours Management
// ============================================

const setOpenHoursSchema = z.object({
    hours: z.array(z.object({
        weekday: z.number().min(0).max(6),
        open_time: z.string().regex(/^\d{2}:\d{2}:\d{2}$/),
        close_time: z.string().regex(/^\d{2}:\d{2}:\d{2}$/)
    }).refine(h => h.close_time > h.open_time, { message: 'Close time must be after open time' }))
});

/**
 * PUT /club-owner/clubs/:clubId/hours
 * Set club open hours (owner or staff)
 */
router.put(
    '/clubs/:clubId/hours',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = setOpenHoursSchema.parse(req.body);
            const hours = await clubOwnerService.setClubOpenHoursWithAccess({
                clubId: req.clubId!,
                hours: data.hours
            });
            res.json(hours);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

/**
 * GET /club-owner/clubs/:clubId/hours
 * Get club open hours (owner or staff)
 */
router.get(
    '/clubs/:clubId/hours',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const hours = await clubOwnerService.getClubOpenHoursWithAccess(req.clubId!);
        res.json(hours);
    })
);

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
 * Create a pricing rule (owner or staff)
 */
router.post(
    '/clubs/:clubId/pricing',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = createPricingRuleSchema.parse(req.body);
            const rule = await clubOwnerService.createPricingRuleWithAccess({
                clubId: req.clubId!,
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
    })
);

/**
 * GET /club-owner/clubs/:clubId/pricing
 * Get all pricing rules for a club (owner or staff)
 */
router.get(
    '/clubs/:clubId/pricing',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const rules = await clubOwnerService.getClubPricingRulesWithAccess(req.clubId!);
        res.json(rules);
    })
);

const bulkReplacePricingSchema = z.object({
    rules: z.array(z.object({
        court_id: z.string().uuid().optional(),
        weekday: z.number().min(0).max(6).optional(),
        start_time: z.string().regex(/^\d{2}:\d{2}:\d{2}$/),
        end_time: z.string().regex(/^\d{2}:\d{2}:\d{2}$/),
        price_total: z.number().min(0),
        currency: z.string().length(3).default('EUR')
    })).min(1, 'At least one pricing rule is required')
});

/**
 * PUT /club-owner/clubs/:clubId/pricing
 * Atomically replace all pricing rules for a club (owner only)
 * This deletes all existing rules and creates new ones in a single transaction
 */
router.put(
    '/clubs/:clubId/pricing',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = bulkReplacePricingSchema.parse(req.body);
            const rules = await clubOwnerService.bulkReplacePricingRules({
                clubId: req.clubId!,
                userId: req.userId!,
                rules: data.rules
            });
            res.json(rules);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

/**
 * DELETE /club-owner/clubs/:clubId/pricing/:ruleId
 * Delete a pricing rule (owner only)
 */
router.delete(
    '/clubs/:clubId/pricing/:ruleId',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        await clubOwnerService.deletePricingRule(req.params.ruleId, req.userId!);
        res.status(204).send();
    })
);

// ============================================
// Bookings & Revenue
// ============================================

/**
 * GET /club-owner/clubs/:clubId/bookings
 * Get bookings for a club (owner or staff)
 */
router.get(
    '/clubs/:clubId/bookings',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const { from, to, status } = req.query;
        const bookings = await clubOwnerService.getClubBookingsWithAccess(
            req.clubId!,
            {
                from: from as string,
                to: to as string,
                status: status as string
            }
        );
        res.json(bookings);
    })
);

const createManualBookingSchema = z.object({
    court_id: z.string().uuid(),
    start_at: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/)),
    duration_minutes: z.union([z.literal(60), z.literal(90), z.literal(120)]),
    guest_id: z.string().uuid().optional(),
    customer_name: z.string().min(1).max(200).optional(),
    customer_phone: z.string().min(5).max(30).optional(),
    customer_email: z.string().email().max(200).optional(),
    notes: z.string().max(500).optional(),
    players_count: z.number().int().min(1).max(8).optional(),
    additional_players: z.array(z.object({
        name: z.string().min(1).max(200),
        phone: z.string().min(5).max(30),
    })).max(7).optional(),
}).refine(data => data.guest_id || data.customer_phone, {
    message: 'Either guest_id or customer_phone is required'
});

/**
 * POST /club-owner/clubs/:clubId/bookings
 * Create a manual/walk-in booking (owner or staff)
 */
router.post(
    '/clubs/:clubId/bookings',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = createManualBookingSchema.parse(req.body);
            const booking = await clubOwnerService.createManualBookingWithAccess({
                clubId: req.clubId!,
                courtId: data.court_id,
                startAt: data.start_at,
                durationMinutes: data.duration_minutes,
                guestId: data.guest_id,
                customerName: data.customer_name,
                customerPhone: data.customer_phone,
                customerEmail: data.customer_email,
                notes: data.notes,
                playersCount: data.players_count,
                additionalPlayers: data.additional_players,
            });
            res.status(201).json(booking);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

const updateBookingSchema = z.object({
    court_id: z.string().uuid().optional(),
    start_at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})?$/, 'Invalid datetime format').optional(),
    status: z.literal('CANCELLED').optional()
}).refine(data => data.court_id || data.start_at || data.status, {
    message: 'At least one of court_id, start_at, or status must be provided'
});

/**
 * PATCH /club-owner/bookings/:bookingId
 * Update a booking (move to different court/time or cancel)
 * Requires club owner or staff access to the booking's club
 */
router.patch(
    '/bookings/:bookingId',
    requireRole('CLUB_OWNER', 'USER', 'ADMIN'),
    asyncHandler(async (req: AuthRequest, res: Response) => {
        try {
            const { bookingId } = req.params;
            const data = updateBookingSchema.parse(req.body);

            // First fetch the booking to get its club_id
            const { data: booking, error: fetchError } = await supabase
                .from('bookings')
                .select('club_id')
                .eq('id', bookingId)
                .single();

            if (fetchError || !booking) {
                throw new BadRequestError('Booking not found');
            }

            // Verify the user has access to this club (owner or staff)
            const { data: staffAccess } = await supabase
                .from('club_staff')
                .select('id')
                .eq('club_id', booking.club_id)
                .eq('user_id', req.userId!)
                .single();

            const { data: club } = await supabase
                .from('clubs')
                .select('owner_user_id')
                .eq('id', booking.club_id)
                .single();

            const isOwner = club?.owner_user_id === req.userId;
            const isStaff = !!staffAccess;
            const isAdmin = req.user?.role === 'ADMIN';

            if (!isOwner && !isStaff && !isAdmin) {
                throw new BadRequestError('You do not have access to this booking');
            }

            const updated = await clubOwnerService.updateBookingWithAccess({
                bookingId,
                clubId: booking.club_id,
                actorUserId: req.userId!,
                courtId: data.court_id,
                startAt: data.start_at,
                status: data.status
            });

            res.json(updated);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

/**
 * POST /club-owner/bookings/:bookingId/check-in
 * Mark a booking as checked in
 */
router.post(
    '/bookings/:bookingId/check-in',
    requireRole('CLUB_OWNER', 'USER', 'ADMIN'),
    asyncHandler(async (req: AuthRequest, res: Response) => {
        const { bookingId } = req.params;

        // Fetch booking and verify access
        const { data: booking, error: fetchError } = await supabase
            .from('bookings')
            .select('club_id, checked_in_at')
            .eq('id', bookingId)
            .single();

        if (fetchError || !booking) {
            throw new BadRequestError('Booking not found');
        }

        // Verify access
        const { data: staffAccess } = await supabase
            .from('club_staff')
            .select('id')
            .eq('club_id', booking.club_id)
            .eq('user_id', req.userId!)
            .single();

        const { data: club } = await supabase
            .from('clubs')
            .select('owner_user_id')
            .eq('id', booking.club_id)
            .single();

        const isOwner = club?.owner_user_id === req.userId;
        const isStaff = !!staffAccess;
        const isAdmin = req.user?.role === 'ADMIN';

        if (!isOwner && !isStaff && !isAdmin) {
            throw new BadRequestError('You do not have access to this booking');
        }

        // Toggle check-in status
        const newCheckedInAt = booking.checked_in_at ? null : new Date().toISOString();

        const { data: updated, error: updateError } = await supabase
            .from('bookings')
            .update({ checked_in_at: newCheckedInAt })
            .eq('id', bookingId)
            .select()
            .single();

        if (updateError) {
            throw new BadRequestError('Failed to update check-in status');
        }

        res.json({ booking: updated, checked_in: !!newCheckedInAt });
    })
);

/**
 * POST /club-owner/bookings/:bookingId/send-reminder
 * Send SMS reminder to customer and mark as sent
 */
router.post(
    '/bookings/:bookingId/send-reminder',
    requireRole('CLUB_OWNER', 'USER', 'ADMIN'),
    asyncHandler(async (req: AuthRequest, res: Response) => {
        const { bookingId } = req.params;
        const { sendBookingReminder } = await import('../sms/sms.service');

        // Fetch booking with related data for SMS
        const { data: booking, error: fetchError } = await supabase
            .from('bookings')
            .select(`
                id,
                club_id,
                start_at,
                reminder_sent_at,
                guests (phone),
                users (phone),
                courts (name),
                clubs (name)
            `)
            .eq('id', bookingId)
            .single();

        if (fetchError || !booking) {
            throw new BadRequestError('Booking not found');
        }

        // Verify access
        const { data: staffAccess } = await supabase
            .from('club_staff')
            .select('id')
            .eq('club_id', booking.club_id)
            .eq('user_id', req.userId!)
            .single();

        const { data: club } = await supabase
            .from('clubs')
            .select('owner_user_id')
            .eq('id', booking.club_id)
            .single();

        const isOwner = club?.owner_user_id === req.userId;
        const isStaff = !!staffAccess;
        const isAdmin = req.user?.role === 'ADMIN';

        if (!isOwner && !isStaff && !isAdmin) {
            throw new BadRequestError('You do not have access to this booking');
        }

        // Only allow sending if not already sent
        if (booking.reminder_sent_at) {
            throw new BadRequestError('Reminder already sent');
        }

        // Get customer phone number
        const customerPhone = (booking.guests as any)?.phone || (booking.users as any)?.phone;
        if (!customerPhone) {
            throw new BadRequestError('No phone number available for this booking');
        }

        // Format date and time for SMS
        const startDate = new Date(booking.start_at);
        const dateStr = startDate.toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'short',
            day: 'numeric'
        });
        const timeStr = startDate.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        });

        // Send SMS reminder
        const smsSent = await sendBookingReminder({
            to: customerPhone,
            clubName: (booking.clubs as any)?.name || 'the club',
            courtName: (booking.courts as any)?.name || 'Court',
            date: dateStr,
            time: timeStr,
            bookingId: booking.id
        });

        // Mark as sent (even if SMS fails in dev mode without Twilio configured)
        const { data: updated, error: updateError } = await supabase
            .from('bookings')
            .update({ reminder_sent_at: new Date().toISOString() })
            .eq('id', bookingId)
            .select()
            .single();

        if (updateError) {
            throw new BadRequestError('Failed to update reminder status');
        }

        res.json({ booking: updated, reminder_sent: true, sms_sent: smsSent });
    })
);

/**
 * GET /club-owner/clubs/:clubId/stats
 * Get dashboard stats for a club (owner or staff)
 * Owners/admins get revenue data, staff only get basic stats
 */
router.get(
    '/clubs/:clubId/stats',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        // Check if user is owner or admin - they get revenue data
        const isOwnerOrAdmin = req.clubAccess?.is_owner || req.clubAccess?.is_admin;
        const period = (req.query.period as string) || 'month';
        const stats = await clubOwnerService.getClubDashboardStats(req.clubId!, isOwnerOrAdmin ?? false, period);
        res.json({ stats });
    })
);

/**
 * GET /club-owner/clubs/:clubId/cancellation-alerts
 * Get user-initiated cancellation alerts (owner or staff)
 */
router.get(
    '/clubs/:clubId/cancellation-alerts',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const alerts = await clubOwnerService.getCancellationAlerts(req.clubId!);
        res.json({ success: true, alerts });
    })
);

/**
 * POST /club-owner/clubs/:clubId/bookings/:bookingId/dismiss-alert
 * Dismiss a cancellation alert (owner or staff)
 */
router.post(
    '/clubs/:clubId/bookings/:bookingId/dismiss-alert',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        await clubOwnerService.dismissCancellationAlert(req.clubId!, req.params.bookingId);
        res.json({ success: true });
    })
);

// ============================================
// Guest Search (for roster builder)
// ============================================

/**
 * GET /club-owner/clubs/:clubId/guests/search
 * Search all club guests by name or phone
 */
router.get(
    '/clubs/:clubId/guests/search',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const search = (req.query.q as string) || '';
        if (search.length < 2) {
            res.json([]);
            return;
        }
        const guests = await clubOwnerService.searchClubGuests(req.clubId!, search);
        res.json(guests);
    })
);

// ============================================
// Booking Players (Roster)
// ============================================

const addPlayerSchema = z.object({
    seat_number: z.number().int().min(1).max(4).optional(),
    name: z.string().min(1).max(200),
    phone: z.string().min(5).max(30),
    email: z.string().email().max(200).optional(),
});

const removePlayerSchema = z.object({
    action: z.enum(['empty', 'reserve']),
});

const claimSeatsSchema = z.object({
    name: z.string().min(1).max(200),
    phone: z.string().min(5).max(30),
    seat_count: z.number().int().min(1).max(4),
});

/**
 * GET /club-owner/clubs/:clubId/bookings/:bookingId/players
 * Get all players for a booking
 */
router.get(
    '/clubs/:clubId/bookings/:bookingId/players',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const players = await clubOwnerService.getBookingPlayers(req.params.bookingId);
        res.json(players);
    })
);

/**
 * POST /club-owner/clubs/:clubId/bookings/:bookingId/players
 * Add a player to a booking seat
 */
router.post(
    '/clubs/:clubId/bookings/:bookingId/players',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = addPlayerSchema.parse(req.body);
            const player = await clubOwnerService.addPlayerToBooking(
                req.params.bookingId,
                req.clubId!,
                data.seat_number,
                { name: data.name, phone: data.phone, email: data.email }
            );
            res.status(201).json(player);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

/**
 * DELETE /club-owner/clubs/:clubId/bookings/:bookingId/players/:seatNumber
 * Remove a player from a booking seat
 */
router.delete(
    '/clubs/:clubId/bookings/:bookingId/players/:seatNumber',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const { action } = removePlayerSchema.parse(req.body);
            const seatNumber = parseInt(req.params.seatNumber, 10);
            if (isNaN(seatNumber) || seatNumber < 1 || seatNumber > 4) {
                throw new BadRequestError('Invalid seat number');
            }
            await clubOwnerService.removePlayerFromBooking(req.params.bookingId, seatNumber, action);
            res.json({ success: true });
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

/**
 * POST /club-owner/clubs/:clubId/bookings/:bookingId/players/claim
 * Claim seats for a second caller
 */
router.post(
    '/clubs/:clubId/bookings/:bookingId/players/claim',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = claimSeatsSchema.parse(req.body);
            const players = await clubOwnerService.claimSeatsForBooking(
                req.params.bookingId,
                req.clubId!,
                { name: data.name, phone: data.phone },
                data.seat_count
            );
            res.status(201).json(players);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

/**
 * GET /club-owner/clubs/:clubId/revenue
 * Get revenue stats for a club (owner only)
 * Query params:
 *   - from: ISO date string (start of period)
 *   - to: ISO date string (end of period)
 *   - detailed: boolean (include breakdowns and comparisons)
 */
router.get(
    '/clubs/:clubId/revenue',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const { from, to, detailed } = req.query;
        const stats = await clubOwnerService.getClubRevenueWithAccess(
            req.clubId!,
            {
                from: from as string,
                to: to as string,
                detailed: detailed === 'true'
            }
        );
        res.json(stats);
    })
);

/**
 * GET /club-owner/clubs/:clubId/payouts
 * Get payout history for a club (owner only)
 */
router.get(
    '/clubs/:clubId/payouts',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const payouts = await clubOwnerService.getClubPayoutsWithAccess(req.clubId!);
        res.json(payouts);
    })
);

// ============================================
// Staff Management
// ============================================

const inviteStaffSchema = z.object({
    user_id: z.string().uuid()
});

/**
 * GET /club-owner/clubs/:clubId/staff
 * Get staff members for a club (owner only)
 */
router.get(
    '/clubs/:clubId/staff',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const staff = await clubOwnerService.getClubStaff(req.clubId!);
        res.json(staff);
    })
);

/**
 * POST /club-owner/clubs/:clubId/staff
 * Invite a user as staff (owner only)
 */
router.post(
    '/clubs/:clubId/staff',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = inviteStaffSchema.parse(req.body);
            const staff = await clubOwnerService.inviteStaff({
                clubId: req.clubId!,
                userId: data.user_id,
                invitedByUserId: req.userId!
            });
            res.status(201).json(staff);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

/**
 * DELETE /club-owner/clubs/:clubId/staff/:staffId
 * Remove a staff member (owner only)
 */
router.delete(
    '/clubs/:clubId/staff/:staffId',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        await clubOwnerService.removeStaff(req.clubId!, req.params.staffId);
        res.status(204).send();
    })
);

// ============================================
// Staff Invites (Token-Based)
// ============================================

const createStaffInviteSchema = z.object({
    email: z.string().email(),
});

/**
 * POST /club-owner/clubs/:clubId/staff-invites
 * Create a staff invite (owner only)
 */
router.post(
    '/clubs/:clubId/staff-invites',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const data = createStaffInviteSchema.parse(req.body);
        const result = await clubOwnerService.createStaffInvite({
            clubId: req.clubId!,
            email: data.email,
            invitedByUserId: req.userId!,
        });
        res.status(201).json(result);
    })
);

/**
 * GET /club-owner/clubs/:clubId/staff-invites
 * Get pending staff invites (owner only)
 */
router.get(
    '/clubs/:clubId/staff-invites',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const invites = await clubOwnerService.getStaffInvites(req.clubId!);
        res.json(invites);
    })
);

/**
 * DELETE /club-owner/clubs/:clubId/staff-invites/:inviteId
 * Cancel a pending staff invite (owner only)
 */
router.delete(
    '/clubs/:clubId/staff-invites/:inviteId',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        await clubOwnerService.cancelStaffInvite(req.clubId!, req.params.inviteId);
        res.status(204).send();
    })
);

/**
 * POST /club-owner/clubs/:clubId/staff-invites/:inviteId/resend
 * Resend a staff invite with new token (owner only)
 */
router.post(
    '/clubs/:clubId/staff-invites/:inviteId/resend',
    requireClubAccess('owner_only'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const result = await clubOwnerService.resendStaffInvite(req.clubId!, req.params.inviteId);
        res.json(result);
    })
);

// ============================================
// Club Players Management
// ============================================

const getPlayersQuerySchema = z.object({
    search: z.string().optional(),
    level: z.coerce.number().min(1).max(10).optional(),
    gender: z.enum(['MALE', 'FEMALE']).optional(),
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(20),
});

/**
 * GET /club-owner/clubs/:clubId/players
 * List club players with search/filter/pagination
 */
router.get(
    '/clubs/:clubId/players',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const query = getPlayersQuerySchema.parse(req.query);
            const result = await clubOwnerService.getClubPlayers(req.clubId!, query);
            res.json(result);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

const createPlayerSchema = z.object({
    name: z.string().min(1).max(200),
    phone: z.string().min(5).max(30),
    level: z.number().min(1).max(10).optional(),
    gender: z.enum(['MALE', 'FEMALE']).optional(),
    email: z.string().email().max(200).optional(),
    notes: z.string().max(500).optional(),
});

/**
 * POST /club-owner/clubs/:clubId/players
 * Create a new club player
 */
router.post(
    '/clubs/:clubId/players',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = createPlayerSchema.parse(req.body);
            const player = await clubOwnerService.createClubPlayer({
                clubId: req.clubId!,
                ...data,
            });
            res.status(201).json(player);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

const updatePlayerSchema = z.object({
    name: z.string().min(1).max(200).optional(),
    phone: z.string().min(5).max(30).optional(),
    level: z.number().min(1).max(10).nullable().optional(),
    gender: z.enum(['MALE', 'FEMALE']).nullable().optional(),
    email: z.string().email().max(200).nullable().optional(),
    notes: z.string().max(500).nullable().optional(),
});

/**
 * PUT /club-owner/clubs/:clubId/players/:playerId
 * Update a club player
 */
router.put(
    '/clubs/:clubId/players/:playerId',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = updatePlayerSchema.parse(req.body);
            const player = await clubOwnerService.updateClubPlayer(
                req.clubId!,
                req.params.playerId,
                data
            );
            res.json(player);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

/**
 * DELETE /club-owner/clubs/:clubId/players/:playerId
 * Delete a club player
 */
router.delete(
    '/clubs/:clubId/players/:playerId',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        await clubOwnerService.deleteClubPlayer(req.clubId!, req.params.playerId);
        res.status(204).send();
    })
);

const importPlayersSchema = z.object({
    players: z.array(z.object({
        name: z.string().min(1),
        phone: z.string().min(1),
        level: z.number().min(1).max(10).optional(),
        gender: z.string().optional(),
        email: z.string().email().optional(),
    })).max(500),
});

/**
 * POST /club-owner/clubs/:clubId/players/import
 * Bulk import players from parsed CSV data
 */
router.post(
    '/clubs/:clubId/players/import',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = importPlayersSchema.parse(req.body);
            const result = await clubOwnerService.importClubPlayers(req.clubId!, data.players);
            res.json(result);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

/**
 * GET /club-owner/clubs/:clubId/players/:guestId/history
 * Get a player's booking history at this club with stats
 */
router.get(
    '/clubs/:clubId/players/:guestId/history',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const page = req.query.page ? Number(req.query.page) : 1;
        const limit = req.query.limit ? Number(req.query.limit) : 20;
        const result = await clubOwnerService.getPlayerHistory(req.clubId!, req.params.guestId, { page, limit });
        res.json(result);
    })
);

/**
 * GET /club-owner/clubs/:clubId/events/:eventId
 * Get event details for the club (participants, counters, etc.)
 */
router.get(
    '/clubs/:clubId/events/:eventId',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        const event = await clubOwnerService.getEventDetailsForClub(req.clubId!, req.params.eventId);
        res.json(event);
    })
);

const addPlayerToEventSchema = z.object({
    guest_id: z.string().uuid(),
});

/**
 * POST /club-owner/clubs/:clubId/events/:eventId/add-player
 * Add a club player (guest) to an open event
 */
router.post(
    '/clubs/:clubId/events/:eventId/add-player',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = addPlayerToEventSchema.parse(req.body);
            const event = await clubOwnerService.addPlayerToEvent(
                req.clubId!,
                req.params.eventId,
                data.guest_id
            );
            res.json(event);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

// ============================================
// Recurring Bookings
// ============================================

const createRecurringBookingSchema = z.object({
    court_id: z.string().uuid(),
    label: z.string().min(1).max(200),
    time: z.string().regex(/^\d{2}:\d{2}$/),
    duration_minutes: z.union([z.literal(60), z.literal(90), z.literal(120)]),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    recurrence: z.object({
        frequency: z.enum(['daily', 'weekly', 'biweekly']),
        days_of_week: z.array(z.number().int().min(0).max(6)).optional(),
        end_type: z.enum(['date', 'count', 'never']),
        end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        count: z.number().int().min(1).max(365).optional(),
    }),
    guest_id: z.string().uuid().optional(),
    customer_name: z.string().min(1).max(200).optional(),
    customer_phone: z.string().min(5).max(30).optional(),
    notes: z.string().max(500).optional(),
    players_count: z.number().int().min(1).max(8).optional(),
    skip_dates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
}).refine(data => data.guest_id || data.customer_phone, {
    message: 'Either guest_id or customer_phone is required'
});

/**
 * POST /club-owner/clubs/:clubId/bookings/recurring
 * Create a recurring booking series
 */
router.post(
    '/clubs/:clubId/bookings/recurring',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = createRecurringBookingSchema.parse(req.body);
            const result = await clubOwnerService.createRecurringBookingWithAccess({
                clubId: req.clubId!,
                courtId: data.court_id,
                label: data.label,
                time: data.time,
                durationMinutes: data.duration_minutes,
                startDate: data.start_date,
                recurrence: data.recurrence,
                guestId: data.guest_id,
                customerName: data.customer_name,
                customerPhone: data.customer_phone,
                notes: data.notes,
                playersCount: data.players_count,
                skipDates: data.skip_dates,
                createdBy: req.userId,
            });
            res.status(result.status === 'created' ? 201 : 200).json(result);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

const cancelSeriesSchema = z.object({
    scope: z.enum(['all', 'future']),
    from_date: z.string().regex(/^\d{4}-\d{2}-\d{2}T/).optional(),
});

/**
 * POST /club-owner/clubs/:clubId/bookings/series/:seriesId/cancel
 * Cancel bookings in a recurring series
 */
router.post(
    '/clubs/:clubId/bookings/series/:seriesId/cancel',
    requireClubAccess('staff_allowed'),
    asyncHandler(async (req: ClubAccessRequest, res: Response) => {
        try {
            const data = cancelSeriesSchema.parse(req.body);
            const result = await clubOwnerService.cancelSeriesBookings(
                req.clubId!,
                req.params.seriesId,
                data.scope,
                data.from_date
            );
            res.json(result);
        } catch (error) {
            if (error instanceof z.ZodError) {
                throw new BadRequestError(error.errors[0].message);
            }
            throw error;
        }
    })
);

// Error handling wrapper
router.use((err: any, _req: AuthRequest, _res: Response, next: any) => {
    logger.error('Club owner error:', err);
    next(err);
});

export default router;
