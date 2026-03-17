import api from './client';
import type { Club, ClubOpenHours, CreateClubData, PricingRule, GalleryImage } from '../types';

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

// Atomic Onboarding
export interface OnboardClubPayload {
  club: CreateClubData;
  hours: Array<{ weekday: number; open_time: string; close_time: string }>;
  courts: Array<{ name: string; type: 'INDOOR' | 'OUTDOOR'; sport?: string }>;
  pricing_rules: Array<{
    weekday?: number;
    start_time: string;
    end_time: string;
    price_total: number;
    currency?: string;
  }>;
}

export async function onboardClub(payload: OnboardClubPayload): Promise<Club> {
  const { data } = await api.post('/club-owner/clubs/onboard', payload);
  return data;
}

// Image Upload (legacy — kept for backwards compat)
export async function uploadClubImage(
  clubId: string,
  file: File,
  type: 'logo' | 'banner'
): Promise<string> {
  const formData = new FormData();
  formData.append('image', file);
  formData.append('type', type);
  const { data } = await api.post(
    `/club-owner/clubs/${clubId}/upload-image`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return data.url;
}

// Gallery
export async function getGalleryImages(clubId: string): Promise<GalleryImage[]> {
  const { data } = await api.get(`/club-owner/clubs/${clubId}/gallery`);
  return data || [];
}

export async function uploadGalleryImage(clubId: string, file: File): Promise<GalleryImage> {
  const formData = new FormData();
  formData.append('image', file);
  const { data } = await api.post(
    `/club-owner/clubs/${clubId}/gallery`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return data;
}

export async function deleteGalleryImage(clubId: string, imageId: string): Promise<void> {
  await api.delete(`/club-owner/clubs/${clubId}/gallery/${imageId}`);
}

export async function reorderGalleryImages(clubId: string, imageIds: string[]): Promise<void> {
  await api.put(`/club-owner/clubs/${clubId}/gallery/reorder`, { image_ids: imageIds });
}
