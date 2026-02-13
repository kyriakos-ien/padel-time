import api from './client';
import type { Court, PricingRule, SportType } from '../types';

export async function getCourts(clubId: string): Promise<Court[]> {
  const { data } = await api.get<Court[]>(`/club-owner/clubs/${clubId}/courts`);
  return data || [];
}

export async function createCourt(
  clubId: string,
  court: { name: string; type: 'INDOOR' | 'OUTDOOR'; sport: SportType }
): Promise<Court> {
  const { data } = await api.post(`/club-owner/clubs/${clubId}/courts`, court);
  return data.court;
}

export async function updateCourt(
  clubId: string,
  courtId: string,
  updates: { name?: string; type?: 'INDOOR' | 'OUTDOOR'; is_active?: boolean }
): Promise<Court> {
  const { data } = await api.patch(`/club-owner/clubs/${clubId}/courts/${courtId}`, updates);
  return data.court;
}

export async function deleteCourt(clubId: string, courtId: string): Promise<void> {
  await api.delete(`/club-owner/clubs/${clubId}/courts/${courtId}`);
}

export async function createPricingRule(
  clubId: string,
  rule: {
    court_id?: string;
    weekday?: number;
    start_time: string;
    end_time: string;
    price_total: number;
    currency: string;
  }
): Promise<PricingRule> {
  const { data } = await api.post(`/club-owner/clubs/${clubId}/pricing`, rule);
  return data.pricing;
}
