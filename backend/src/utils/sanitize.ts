/**
 * Strip sensitive fields from user objects before sending to clients.
 * Even though TypeScript's User type doesn't include password_hash,
 * Supabase's .select('*') returns it from the DB and JSON.stringify includes it.
 */

const SENSITIVE_USER_FIELDS = [
    'password_hash',
    'invite_token',
    'invite_token_expires_at',
] as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function sanitizeUser<T>(user: T): T {
    if (!user || typeof user !== 'object') return user;
    const sanitized = { ...user } as any;
    for (const field of SENSITIVE_USER_FIELDS) {
        delete sanitized[field];
    }
    return sanitized;
}

export function sanitizeUsers<T>(users: T[]): T[] {
    return users.map(sanitizeUser);
}
