import api from './client';
import type { Club, ClubOpenHours, CreateClubData, PricingRule } from '../types';

export async function getClubs(): Promise<Club[]> {
  const { data } = await api.get('/club-owner/clubs');
  return data || [];
}

export async function createClub(clubData: CreateClubData): Promise<Club> {
  const { data } = await api.post('/club-owner/clubs', clubData);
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

// Complete Setup
export async function completeSetup(clubId: string): Promise<Club> {
  const { data } = await api.post(`/club-owner/clubs/${clubId}/complete-setup`);
  return data;
}
