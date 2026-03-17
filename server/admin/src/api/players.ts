import api from './client';
import type { ClubPlayer, PaginatedPlayers, ImportResult, EventDetails, PlayerHistoryResult } from '../types';

// ============================================
// Club Players
// ============================================

interface GetPlayersOptions {
  search?: string;
  level?: number;
  gender?: string;
  page?: number;
  limit?: number;
}

export async function getPlayers(clubId: string, options: GetPlayersOptions = {}): Promise<PaginatedPlayers> {
  const params = new URLSearchParams();
  if (options.search) params.set('search', options.search);
  if (options.level) params.set('level', String(options.level));
  if (options.gender) params.set('gender', options.gender);
  if (options.page) params.set('page', String(options.page));
  if (options.limit) params.set('limit', String(options.limit));

  const response = await api.get(`/club-owner/clubs/${clubId}/players?${params.toString()}`);
  return response.data;
}

interface CreatePlayerData {
  name: string;
  phone: string;
  level?: number;
  gender?: string;
  email?: string;
  notes?: string;
}

export async function createPlayer(clubId: string, data: CreatePlayerData): Promise<ClubPlayer> {
  const response = await api.post(`/club-owner/clubs/${clubId}/players`, data);
  return response.data;
}

interface UpdatePlayerData {
  name?: string;
  phone?: string;
  level?: number | null;
  gender?: string | null;
  email?: string | null;
  notes?: string | null;
}

export async function updatePlayer(clubId: string, playerId: string, data: UpdatePlayerData): Promise<ClubPlayer> {
  const response = await api.put(`/club-owner/clubs/${clubId}/players/${playerId}`, data);
  return response.data;
}

export async function deletePlayer(clubId: string, playerId: string): Promise<void> {
  await api.delete(`/club-owner/clubs/${clubId}/players/${playerId}`);
}

interface ImportPlayerRow {
  name: string;
  phone: string;
  level?: number;
  gender?: string;
  email?: string;
}

export async function importPlayers(clubId: string, players: ImportPlayerRow[]): Promise<ImportResult> {
  const response = await api.post(`/club-owner/clubs/${clubId}/players/import`, { players });
  return response.data;
}

// ============================================
// Player History
// ============================================

export async function getPlayerHistory(clubId: string, guestId: string, page: number = 1): Promise<PlayerHistoryResult> {
  const response = await api.get(`/club-owner/clubs/${clubId}/players/${guestId}/history`, {
    params: { page, limit: 20 },
  });
  return response.data;
}

// ============================================
// Event Details & Player Assignment
// ============================================

export async function getEventDetails(clubId: string, eventId: string): Promise<EventDetails> {
  const response = await api.get(`/club-owner/clubs/${clubId}/events/${eventId}`);
  return response.data;
}

export async function addPlayerToEvent(clubId: string, eventId: string, guestId: string): Promise<EventDetails> {
  const response = await api.post(`/club-owner/clubs/${clubId}/events/${eventId}/add-player`, { guest_id: guestId });
  return response.data;
}

// ============================================
// Guest Search (for roster builder)
// ============================================

export interface GuestSearchResult {
  id: string;
  name: string;
  phone: string;
  email: string | null;
}

export async function searchGuests(clubId: string, query: string): Promise<GuestSearchResult[]> {
  const response = await api.get(`/club-owner/clubs/${clubId}/guests/search`, {
    params: { q: query },
  });
  return response.data;
}
