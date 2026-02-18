import api from './client';

export interface InviteClubOwnerData {
  email: string;
}

export interface InviteClubOwnerResponse {
  user: {
    id: string;
    email: string;
  };
  invite_url: string;
  email_sent: boolean;
}

export interface PendingInvite {
  id: string;
  email: string;
  invited_at: string;
  days_since_invite: number;
  expired: boolean;
}

export interface PendingInvitesResponse {
  invites: PendingInvite[];
  total: number;
}

export interface ResendInviteResponse {
  user: {
    id: string;
    email: string;
  };
  invite_url: string;
  email_sent: boolean;
}

/**
 * Create a club owner invite (admin only)
 * Only requires email - owner fills in club details during onboarding
 */
export async function inviteClubOwner(data: InviteClubOwnerData): Promise<InviteClubOwnerResponse> {
  const response = await api.post<InviteClubOwnerResponse>('/admin/clubs/invite', data);
  return response.data;
}

/**
 * Get all pending club owner invites (admin only)
 */
export async function getPendingInvites(): Promise<PendingInvitesResponse> {
  const response = await api.get<PendingInvitesResponse>('/admin/clubs/pending');
  return response.data;
}

/**
 * Resend a club owner invite with a new token (admin only)
 */
export async function resendInvite(userId: string): Promise<ResendInviteResponse> {
  const response = await api.post<ResendInviteResponse>(`/admin/invites/${userId}/resend`);
  return response.data;
}

/**
 * Cancel a pending club owner invite (admin only)
 */
export async function cancelInvite(userId: string): Promise<void> {
  await api.delete(`/admin/invites/${userId}`);
}

// ============================================
// Public invite validation (no auth required)
// ============================================

export interface ValidateInviteResponse {
  valid: boolean;
  email?: string;
  expired?: boolean;
}

export interface AcceptInviteData {
  token: string;
  password: string;
  first_name: string;
  last_name: string;
  gender: 'MALE' | 'FEMALE';
  phone_number?: string;
}

export interface AcceptInviteResponse {
  success: boolean;
  user: {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    role: string;
  };
  token: string;
  message: string;
}

/**
 * Validate an invite token (public, no auth)
 */
export async function validateInvite(token: string): Promise<ValidateInviteResponse> {
  const response = await api.get<ValidateInviteResponse>(`/auth/invite/${token}`);
  return response.data;
}

/**
 * Accept an invite and create account (public, no auth)
 */
export async function acceptInvite(data: AcceptInviteData): Promise<AcceptInviteResponse> {
  const response = await api.post<AcceptInviteResponse>('/auth/invite/accept', data);
  return response.data;
}
