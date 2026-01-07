import { Request, Response, NextFunction } from 'express';
import { UnauthorizedError } from '../utils/errors';
import { verifyToken } from '../auth/auth.service';
import supabase from '../db/client';
import { User } from '../types/database';

export interface AuthRequest extends Request {
    user?: User;
    userId?: string;
}

/**
 * Middleware to verify JWT and attach user to request
 */
export async function authenticate(
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new UnauthorizedError('No token provided');
        }

        const token = authHeader.substring(7);
        const decoded = verifyToken(token);

        // Fetch user from database
        const { data: user, error } = await supabase
            .from('users')
            .select('*')
            .eq('id', decoded.userId)
            .is('deleted_at', null)
            .single();

        if (error || !user) {
            throw new UnauthorizedError('User not found');
        }

        req.user = user;
        req.userId = user.id;
        next();
    } catch (error) {
        next(error);
    }
}

/**
 * Middleware to check user role
 */
export function requireRole(...roles: string[]) {
    return (req: AuthRequest, res: Response, next: NextFunction) => {
        if (!req.user) {
            return next(new UnauthorizedError('Authentication required'));
        }

        if (!roles.includes(req.user.role)) {
            return next(new UnauthorizedError('Insufficient permissions'));
        }

        next();
    };
}
