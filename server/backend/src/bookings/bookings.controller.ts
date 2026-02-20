import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/errors';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import * as bookingService from './bookings.service';

const router = Router();

// All booking routes require authentication
router.use(authenticate);

const createPrivateBookingSchema = z.union([
    z.object({ slot_id: z.string().uuid() }),
    z.object({
        court_id: z.string().uuid(),
        start_at: z.string().datetime(),
        end_at: z.string().datetime(),
    }),
]);

const cancelBookingSchema = z.object({
    booking_id: z.string().uuid()
});

/**
 * POST /bookings/private
 * Create a private booking
 */
router.post('/private', asyncHandler(async (req: AuthRequest, res) => {
    const body = createPrivateBookingSchema.parse(req.body);

    let result;
    if ('slot_id' in body) {
        result = await bookingService.createPrivateBooking(req.userId!, body.slot_id);
    } else {
        // Just-in-time slot creation from court_id + start_at + end_at
        const slotId = await bookingService.ensureSlotExists(
            body.court_id,
            body.start_at,
            body.end_at
        );
        result = await bookingService.createPrivateBooking(req.userId!, slotId);
    }

    res.json({
        success: true,
        booking: result.booking,
        payment_intent: result.paymentIntent
    });
}));

/**
 * GET /bookings/:id
 * Get a specific booking by ID
 */
router.get('/:id', asyncHandler(async (req: AuthRequest, res) => {
    const bookingId = req.params.id;

    // Validate UUID format
    const uuidSchema = z.string().uuid();
    uuidSchema.parse(bookingId);

    const booking = await bookingService.getBookingById(req.userId!, bookingId);

    res.json({
        success: true,
        booking
    });
}));

/**
 * POST /bookings/:id/cancel
 * Cancel a booking
 */
router.post('/:id/cancel', asyncHandler(async (req: AuthRequest, res) => {
    const bookingId = req.params.id;

    const result = await bookingService.cancelBooking(
        req.userId!,
        bookingId
    );

    res.json({
        success: true,
        refund_issued: result.refundIssued,
        refund_amount: result.refundAmount
    });
}));

/**
 * GET /bookings
 * Get user's bookings
 */
router.get('/', asyncHandler(async (req: AuthRequest, res) => {
    const bookings = await bookingService.getUserBookings(req.userId!);

    res.json({
        success: true,
        bookings
    });
}));

export default router;
