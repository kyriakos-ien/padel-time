import api from './client';
import type { Club, ClubOpenHours, CreateClubData, PricingRule } from '../types';

export async function getClubs(): Promise<Club[]> {
  const { data } = await api.get('/club-owner/clubs');
  return data || [];
}

export async function getClub(clubId: string): Promise<Club> {
  const { data } = await api.get(`/club-owner/clubs/${clubId}`);
  return data;
}

export async function createClub(clubData: CreateClubData): Promise<Club> {
  const { data } = await api.post('/club-owner/clubs', clubData);
  return data;
}

export async function updateClub(
  clubId: string,
  updates: Partial<CreateClubData>
): Promise<Club> {
  const { data } = await api.patch(`/club-owner/clubs/${clubId}`, updates);
  return data;
}

// Operating Hours
export async function getClubHours(clubId: string): Promise<ClubOpenHours[]> {
  const { data } = await api.get(`/club-owner/clubs/${clubId}/hours`);
  return data || [];
}

export async function setClubHours(
  clubId: string,
  hours: Array<{ weekday: number; open_time: string; close_time: string }>
): Promise<ClubOpenHours[]> {
  const { data } = await api.put(`/club-owner/clubs/${clubId}/hours`, { hours });
  return data || [];
}

// Pricing
export async function getClubPricing(clubId: string): Promise<PricingRule[]> {
  const { data } = await api.get(`/club-owner/clubs/${clubId}/pricing`);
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
  const { data } = await api.post(`/club-owner/clubs/${clubId}/pricing`, {
    ...rule,
    currency: rule.currency || 'EUR',
  });
  return data;
}

export async function deletePricingRule(ruleId: string): Promise<void> {
  await api.delete(`/club-owner/pricing/${ruleId}`);
}

// Complete Setup
export async function completeSetup(clubId: string): Promise<Club> {
  const { data } = await api.post(`/club-owner/clubs/${clubId}/complete-setup`);
  return data;
}
