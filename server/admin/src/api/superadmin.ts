import api from './client';
import type { AdminUser, AdminClub, PlatformStats, UserRole } from '../types';

interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

interface ListUsersParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: UserRole | '';
}

interface ListClubsParams {
  page?: number;
  limit?: number;
  search?: string;
  city?: string;
}

export async function listUsers(params: ListUsersParams = {}): Promise<PaginatedResponse<AdminUser>> {
  const page = params.page ?? 1;
  const limit = params.limit ?? 50;
  const offset = (page - 1) * limit;

  const { data } = await api.get<{ users: AdminUser[]; total: number }>('/admin/users', {
    params: {
      limit,
      offset,
      search: params.search,
      role: params.role || undefined,
    },
  });

  return {
    data: data.users,
    total: data.total,
    page,
    limit,
  };
}

export async function updateUser(
  userId: string,
  updates: Partial<Pick<AdminUser, 'first_name' | 'last_name' | 'email' | 'role' | 'level' | 'trust_score'>>
): Promise<AdminUser> {
  const { data } = await api.patch(`/admin/users/${userId}`, updates);
  return data;
}

export async function deleteUser(userId: string): Promise<void> {
  await api.delete(`/admin/users/${userId}`);
}

export async function impersonateUser(userId: string): Promise<{ user: AdminUser; token: string }> {
  const { data } = await api.post(`/admin/users/${userId}/impersonate`);
  return data;
}

export async function listClubs(params: ListClubsParams = {}): Promise<PaginatedResponse<AdminClub>> {
  const page = params.page ?? 1;
  const limit = params.limit ?? 50;
  const offset = (page - 1) * limit;

  const { data } = await api.get<{ clubs: AdminClub[]; total: number }>('/admin/clubs', {
    params: {
      limit,
      offset,
      search: params.search,
      city: params.city || undefined,
    },
  });

  return {
    data: data.clubs,
    total: data.total,
    page,
    limit,
  };
}

export async function updateClub(
  clubId: string,
  updates: Partial<Pick<AdminClub, 'name' | 'is_active' | 'owner_user_id'>>
): Promise<AdminClub> {
  const { data } = await api.patch(`/admin/clubs/${clubId}`, updates);
  return data;
}

export async function getPlatformStats(): Promise<PlatformStats> {
  const { data } = await api.get('/admin/stats');
  return data;
}
