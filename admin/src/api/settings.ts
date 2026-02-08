import api from './client';
import type { Club, ClubOpenHours, PricingRule } from '../types';

export async function getClubDetails(clubId: string): Promise<Club> {
  const { data } = await api.get<Club>(`/club-owner/clubs/${clubId}`);
  return data;
}

export async function updateClub(
  clubId: string,
  updates: Partial<Club>
): Promise<Club> {
  const { data } = await api.patch<Club>(`/club-owner/clubs/${clubId}`, updates);
  return data;
}

export async function getOperatingHours(clubId: string): Promise<ClubOpenHours[]> {
  const { data } = await api.get<ClubOpenHours[]>(`/club-owner/clubs/${clubId}/hours`);
  return data || [];
}

export async function updateOperatingHours(
  clubId: string,
  hours: Array<{ weekday: number; open_time: string; close_time: string }>
): Promise<ClubOpenHours[]> {
  const { data } = await api.put<ClubOpenHours[]>(`/club-owner/clubs/${clubId}/hours`, { hours });
  return data || [];
}

export async function getPricingRules(clubId: string): Promise<PricingRule[]> {
  const { data } = await api.get<PricingRule[]>(`/club-owner/clubs/${clubId}/pricing`);
  return data || [];
}

export async function createPricingRule(
  clubId: string,
  rule: {
    weekday?: number;
    start_time: string;
    end_time: string;
    price_total: number;
    currency?: string;
  }
): Promise<PricingRule> {
  const { data } = await api.post<PricingRule>(`/club-owner/clubs/${clubId}/pricing`, {
    ...rule,
    currency: rule.currency || 'EUR',
  });
  return data;
}

export async function deletePricingRule(ruleId: string): Promise<void> {
  await api.delete(`/club-owner/pricing/${ruleId}`);
}

export async function replacePricingRules(
  clubId: string,
  rules: Array<{
    court_id?: string;
    weekday?: number;
    start_time: string;
    end_time: string;
    price_total: number;
    currency?: string;
  }>
): Promise<PricingRule[]> {
  const { data } = await api.put<PricingRule[]>(`/club-owner/clubs/${clubId}/pricing`, {
    rules: rules.map((r) => ({ ...r, currency: r.currency || 'EUR' })),
  });
  return data || [];
}
