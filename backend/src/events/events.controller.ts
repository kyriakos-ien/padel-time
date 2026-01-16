import { Router, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/errors';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import * as eventService from './events.service';
import * as matchResultService from '../match-results/match-results.service';

const router = Router();

router.use(authenticate);

const createEventSchema = z.object({
    slot_id: z.string().uuid(),
    gender_rule: z.enum(['MIXED', 'SAME_GENDER']),
    match_type: z.enum(['COMPETITIVE', 'FRIENDLY']),
    partner_user_id: z.string().uuid().optional()
});

const joinEventSchema = z.object({
    team: z.enum(['TEAM1', 'TEAM2'])
});

const confirmPaymentSchema = z.object({
    payment_intent_id: z.string()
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
        data.match_type,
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
    const data = joinEventSchema.parse(req.body);

    const result = await eventService.joinEvent(req.userId!, eventId, data.team);

    res.json({
        success: true,
        participant: result.participant,
        payment_intent: result.paymentIntent
    });
}));

/**
 * POST /events/:id/confirm-payment
 * Confirm payment after Stripe payment succeeds
 * Updates event counters and adds user to the match
 */
router.post('/:id/confirm-payment', asyncHandler(async (req: AuthRequest, res) => {
    const eventId = req.params.id;
    const data = confirmPaymentSchema.parse(req.body);

    const result = await eventService.confirmJoinPayment(
        req.userId!,
        eventId,
        data.payment_intent_id
    );

    res.json({
        success: true,
        event: result.event
    });
}));

/**
 * PATCH /events/:id/switch-team
 * Switch team in a public game (before game is full)
 */
router.patch('/:id/switch-team', asyncHandler(async (req: AuthRequest, res) => {
    const eventId = req.params.id;

    const result = await eventService.switchTeam(req.userId!, eventId);

    res.json({
        success: true,
        new_team: result.newTeam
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

/**
 * GET /events/requiring-score
 * Get most recent ended event requiring score submission (event creator only)
 * MUST be defined before /:id route
 */
router.get('/requiring-score', asyncHandler(async (req: AuthRequest, res) => {
    const event = await eventService.getEventRequiringScore(req.userId!);

    if (!event) {
        return res.status(404).json({
            error: {
                message: 'No event requiring score submission',
                statusCode: 404
            }
        });
    }

    res.json({
        success: true,
        event
    });
}));

/**
 * GET /events/my
 * Get user's events (as creator or participant) with match result status
 * MUST be defined before /:id route
 */
router.get('/my', asyncHandler(async (req: AuthRequest, res) => {
    const events = await eventService.getMyEvents(req.userId!);

    res.json({
        success: true,
        events
    });
}));

// Match result routes for events (MUST be defined BEFORE /:id route)
// Validation schemas
const setSchema = z.object({
    team1_score: z.number().int().min(0).max(7),
    team2_score: z.number().int().min(0).max(7)
}).refine(
    (data) => data.team1_score !== data.team2_score,
    { message: 'Sets cannot be tied' }
);

const submitMatchResultSchema = z.object({
    team1: z.array(z.string().uuid()).length(2, 'Must have exactly 2 players in team1'),
    team2: z.array(z.string().uuid()).length(2, 'Must have exactly 2 players in team2'),
    sets: z.array(setSchema).min(2, 'Must have at least 2 sets').max(3, 'Must have at most 3 sets')
}).refine(
    (data) => {
        const allPlayers = [...data.team1, ...data.team2];
        const uniquePlayers = new Set(allPlayers);
        return uniquePlayers.size === 4;
    },
    { message: 'Each player can only be in one team' }
).refine(
    (data) => {
        // Check that one team wins 2 sets
        let team1Wins = 0;
        let team2Wins = 0;
        for (const set of data.sets) {
            if (set.team1_score > set.team2_score) team1Wins++;
            else if (set.team2_score > set.team1_score) team2Wins++;
        }
        return team1Wins === 2 || team2Wins === 2;
    },
    { message: 'One team must win 2 sets' }
);

/**
 * POST /events/:id/match-results
 * Submit match result for an event (event creator only)
 * MUST be defined before GET /events/:id route
 */
router.post('/:id/match-results', asyncHandler(async (req: AuthRequest, res: Response) => {
    const eventId = req.params.id;
    const data = submitMatchResultSchema.parse(req.body);

    const matchResult = await matchResultService.submitMatchResult(
        req.userId!,
        eventId,
        data
    );

    res.json({
        success: true,
        match_result: matchResult
    });
}));

/**
 * GET /events/:id/match-result
 * Get match result for an event (if exists)
 * MUST be defined before GET /events/:id route
 */
router.get('/:id/match-result', asyncHandler(async (req: AuthRequest, res: Response) => {
    const eventId = req.params.id;

    const matchResult = await matchResultService.getMatchResultForEvent(eventId);

    if (!matchResult) {
        return res.status(404).json({
            error: {
                message: 'Match result not found',
                statusCode: 404
            }
        });
    }

    res.json({
        success: true,
        match_result: matchResult
    });
}));

/**
 * GET /events/:id
 * Get a specific event by ID
 * Can view any event (open events are public, user's own events always accessible)
 * MUST be last route with /:id pattern to avoid conflicts
 */
router.get('/:id', asyncHandler(async (req: AuthRequest, res) => {
    const eventId = req.params.id;

    // Get event by ID (any event can be viewed)
    const event = await eventService.getEventById(eventId);

    if (!event) {
        return res.status(404).json({
            error: {
                message: 'Event not found',
                statusCode: 404
            }
        });
    }

    res.json({
        success: true,
        event
    });
}));

export default router;
