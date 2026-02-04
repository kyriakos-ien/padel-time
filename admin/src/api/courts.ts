import api from './client';
import type { Court, PricingRule, SportType } from '../types';

interface PricingResponse {
  pricing: PricingRule[];
}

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
  courtId: string,
  updates: { name?: string; type?: 'INDOOR' | 'OUTDOOR'; is_active?: boolean }
): Promise<Court> {
  const { data } = await api.patch(`/club-owner/courts/${courtId}`, updates);
  return data.court;
}

export async function deleteCourt(courtId: string): Promise<void> {
  await api.delete(`/club-owner/courts/${courtId}`);
}

export async function getPricingRules(clubId: string): Promise<PricingRule[]> {
  const { data } = await api.get<PricingResponse>(`/club-owner/clubs/${clubId}/pricing`);
  return data.pricing || [];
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

export async function deletePricingRule(ruleId: string): Promise<void> {
  await api.delete(`/club-owner/pricing/${ruleId}`);
}
