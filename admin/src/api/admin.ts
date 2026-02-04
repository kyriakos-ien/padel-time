import api from './client';
import { Club, PendingClub } from '../types';

export interface InviteClubData {
  name: string;
  address: string;
  city: string;
  country: string;
  postal_code?: string;
  timezone: string;
  latitude: number;
  longitude: number;
  invited_email: string;
  courts_count?: number;
  phone?: string;
}

export interface InviteClubResponse {
  club: Club;
  invite_url: string;
}

export interface PendingInvitesResponse {
  clubs: PendingClub[];
  total: number;
}

export interface ResendInviteResponse {
  club: Club;
  invite_url: string;
}

/**
 * Create a club invite (admin only)
 */
export async function inviteClub(data: InviteClubData): Promise<InviteClubResponse> {
  const response = await api.post<InviteClubResponse>('/admin/clubs/invite', data);
  return response.data;
}

/**
 * Get all pending club invites (admin only)
 */
export async function getPendingInvites(): Promise<PendingInvitesResponse> {
  const response = await api.get<PendingInvitesResponse>('/admin/clubs/pending');
  return response.data;
}

/**
 * Resend a club invite with a new token (admin only)
 */
export async function resendInvite(clubId: string): Promise<ResendInviteResponse> {
  const response = await api.post<ResendInviteResponse>(`/admin/clubs/${clubId}/resend-invite`);
  return response.data;
}

// ============================================
// Public invite validation (no auth required)
// ============================================

export interface ValidateInviteResponse {
  valid: boolean;
  club?: {
    id: string;
    name: string;
    city: string;
    country: string;
  };
  owner_email?: string;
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
