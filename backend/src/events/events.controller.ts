import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/errors';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import * as eventService from './events.service';

const router = Router();

router.use(authenticate);

const createEventSchema = z.object({
    slot_id: z.string().uuid(),
    gender_rule: z.enum(['MIXED', 'SAME_GENDER']),
    partner_user_id: z.string().uuid().optional()
});

const joinEventSchema = z.object({
    event_id: z.string().uuid()
});

/**
 * POST /events
 * Create a public game
 */
router.post('/', asyncHandler(async (req: AuthRequest, res) => {
    const data = createEventSchema.parse(req.body);

    const result = await eventService.createEvent(
        req.userId!,
        data.slot_id,
        data.gender_rule,
        data.partner_user_id
    );

    res.json({
        success: true,
        event: result.event,
        booking: result.booking,
        payment_intent: result.paymentIntent
    });
}));

/**
 * POST /events/:id/join
 * Join a public game
 */
router.post('/:id/join', asyncHandler(async (req: AuthRequest, res) => {
    const eventId = req.params.id;

    const result = await eventService.joinEvent(req.userId!, eventId);

    res.json({
        success: true,
        participant: result.participant,
        payment_intent: result.paymentIntent
    });
}));

/**
 * POST /events/:id/cancel-participation
 * Cancel participation in a public game
 */
router.post('/:id/cancel-participation', asyncHandler(async (req: AuthRequest, res) => {
    const eventId = req.params.id;

    const result = await eventService.cancelParticipation(req.userId!, eventId);

    res.json({
        success: true,
        refund_issued: result.refundIssued,
        refund_amount: result.refundAmount
    });
}));

/**
 * POST /events/:id/creator-cancel
 * Creator cancels and transfers ownership
 */
router.post('/:id/creator-cancel', asyncHandler(async (req: AuthRequest, res) => {
    const eventId = req.params.id;

    const result = await eventService.creatorCancel(req.userId!, eventId);

    res.json({
        success: true,
        new_creator_id: result.newCreatorId,
        refund_issued: result.refundIssued
    });
}));

/**
 * GET /events
 * List available public games
 */
router.get('/', asyncHandler(async (req: AuthRequest, res) => {
    const events = await eventService.getAvailableEvents(req.userId!);

    res.json({
        success: true,
        events
    });
}));

export default router;
