import supabase from '../db/client';
import { AuditLog } from '../types/database';

interface CreateAuditLogParams {
    actor_user_id?: string;
    action: string;
    entity_type: string;
    entity_id: string;
    metadata?: Record<string, any>;
}

/**
 * Create an audit log entry
 */
export async function createAuditLog(params: CreateAuditLogParams): Promise<void> {
    await supabase.from('audit_logs').insert({
        actor_user_id: params.actor_user_id || null,
        action: params.action,
        entity_type: params.entity_type,
        entity_id: params.entity_id,
        metadata: params.metadata || {}
    });
}
