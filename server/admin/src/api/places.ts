import api from './client';
import type { PlacePrediction, PlaceDetails } from '../types';

export async function getSessionToken(): Promise<string> {
  const { data } = await api.get<{ session_token: string }>('/places/session-token');
  return data.session_token;
}

export async function getAutocomplete(
  input: string,
  sessionToken: string
): Promise<PlacePrediction[]> {
  const { data } = await api.get<{ predictions: PlacePrediction[] }>(
    '/places/autocomplete',
    { params: { input, session_token: sessionToken } }
  );
  return data.predictions;
}

export async function getPlaceDetails(
  placeId: string,
  sessionToken: string
): Promise<PlaceDetails> {
  const { data } = await api.get<PlaceDetails>(
    '/places/details',
    { params: { place_id: placeId, session_token: sessionToken } }
  );
  return data;
}
