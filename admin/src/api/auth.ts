import api from './client';
import type { User, Club } from '../types';

interface LoginResponse {
  user: User;
  token: string;
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>('/auth/email/login', { email, password });
  return data;
}

export async function getClubs(): Promise<Club[]> {
  const { data } = await api.get<Club[]>('/club-owner/clubs');
  return data || [];
}

export async function getCurrentUser(): Promise<User> {
  const { data } = await api.get<{ user: User }>('/users/me');
  return data.user;
}
