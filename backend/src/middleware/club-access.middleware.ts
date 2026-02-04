import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth.middleware';
import { ForbiddenError, NotFoundError } from '../utils/errors';
import supabase from '../db/client';
import { ClubAccessResult } from '../types/database';

export interface ClubAccessRequest extends AuthRequest {
    clubAccess?: ClubAccessResult;
    clubId?: string;
}

/**
 * Permission levels for club endpoints
 */
export type ClubPermission = 'owner_only' | 'staff_allowed';

/**
 * Middleware factory to check club access
 *
 * @param permission - 'owner_only' restricts to owner and superadmin
 *                   - 'staff_allowed' allows owner, staff, and superadmin
 * @param clubIdParam - The route parameter name for clubId (default: 'clubId')
 */
export function requireClubAccess(permission: ClubPermission, clubIdParam = 'clubId') {
    return async (req: ClubAccessRequest, res: Response, next: NextFunction) => {
        try {
            const userId = req.userId;
            const clubId = req.params[clubIdParam];

            if (!userId) {
                return next(new ForbiddenError('Authentication required'));
            }

            if (!clubId) {
                return next(new ForbiddenError('Club ID required'));
            }

            // Check access using RPC function
            const { data, error } = await supabase
                .rpc('check_club_access', {
                    check_user_id: userId,
                    check_club_id: clubId
                }) as { data: ClubAccessResult[] | null; error: any };

            if (error) {
                // If RPC doesn't exist yet, fall back to manual check
                const accessResult = await checkClubAccessManually(userId, clubId, req.user?.role);

                if (!accessResult.has_access) {
                    return next(new ForbiddenError('You do not have access to this club'));
                }

                if (permission === 'owner_only' && !accessResult.is_owner && !accessResult.is_admin) {
                    return next(new ForbiddenError('Only club owners can perform this action'));
                }

                req.clubAccess = accessResult;
                req.clubId = clubId;
                return next();
            }

            if (!data || data.length === 0) {
                return next(new NotFoundError('Club not found'));
            }

            const access = data[0];

            if (!access.has_access) {
                return next(new ForbiddenError('You do not have access to this club'));
            }

            // Check permission level
            if (permission === 'owner_only') {
                if (!access.is_owner && !access.is_admin) {
                    return next(new ForbiddenError('Only club owners can perform this action'));
                }
            }

            // Attach access info to request
            req.clubAccess = access;
            req.clubId = clubId;
            next();
        } catch (error) {
            next(error);
        }
    };
}

/**
 * Fallback manual access check (used if RPC function doesn't exist)
 */
async function checkClubAccessManually(
    userId: string,
    clubId: string,
    userRole?: string
): Promise<ClubAccessResult> {
    // Superadmin has full access
    if (userRole === 'ADMIN') {
        return { has_access: true, is_owner: false, is_staff: false, is_admin: true };
    }

    // Check if user is owner
    const { data: club } = await supabase
        .from('clubs')
        .select('owner_user_id')
        .eq('id', clubId)
        .single();

    if (!club) {
        return { has_access: false, is_owner: false, is_staff: false, is_admin: false };
    }

    if (club.owner_user_id === userId) {
        return { has_access: true, is_owner: true, is_staff: false, is_admin: false };
    }

    // Check if user is staff
    const { data: staffRecord } = await supabase
        .from('club_staff')
        .select('id')
        .eq('club_id', clubId)
        .eq('user_id', userId)
        .single();

    if (staffRecord) {
        return { has_access: true, is_owner: false, is_staff: true, is_admin: false };
    }

    return { has_access: false, is_owner: false, is_staff: false, is_admin: false };
}

/**
 * Middleware to require ADMIN role (superadmin only)
 */
export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
    if (!req.user || req.user.role !== 'ADMIN') {
        return next(new ForbiddenError('Admin access required'));
    }
    next();
}
