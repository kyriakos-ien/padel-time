import api from './client';
import type { ClubStaff, StaffInvite, StaffInviteValidation } from '../types';

// ============================================
// Staff Management
// ============================================

export async function getStaff(clubId: string): Promise<ClubStaff[]> {
  const response = await api.get(`/club-owner/clubs/${clubId}/staff`);
  return response.data;
}

export async function removeStaff(clubId: string, staffId: string): Promise<void> {
  await api.delete(`/club-owner/clubs/${clubId}/staff/${staffId}`);
}

// ============================================
// Staff Invites
// ============================================

export async function getStaffInvites(clubId: string): Promise<StaffInvite[]> {
  const response = await api.get(`/club-owner/clubs/${clubId}/staff-invites`);
  return response.data;
}

export async function createStaffInvite(
  clubId: string,
  email: string
): Promise<{ invite: StaffInvite; invite_url: string }> {
  const response = await api.post(`/club-owner/clubs/${clubId}/staff-invites`, { email });
  return response.data;
}

export async function cancelStaffInvite(clubId: string, inviteId: string): Promise<void> {
  await api.delete(`/club-owner/clubs/${clubId}/staff-invites/${inviteId}`);
}

export async function resendStaffInvite(
  clubId: string,
  inviteId: string
): Promise<{ invite: StaffInvite; invite_url: string }> {
  const response = await api.post(`/club-owner/clubs/${clubId}/staff-invites/${inviteId}/resend`);
  return response.data;
}

// ============================================
// Public Staff Invite Endpoints
// ============================================

export async function validateStaffInvite(token: string): Promise<StaffInviteValidation> {
  const response = await api.get(`/auth/staff-invite/${token}`);
  return response.data;
}

export async function acceptStaffInvite(data: {
  token: string;
  password?: string;
  first_name?: string;
  last_name?: string;
}): Promise<{
  success: boolean;
  user: any;
  token: string;
  club: { id: string; name: string };
  isNewUser: boolean;
  message: string;
}> {
  const response = await api.post('/auth/staff-invite/accept', data);
  return response.data;
}
