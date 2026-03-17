import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createManualBooking, cancelBooking, updateBooking, checkInBooking, sendBookingReminder, dismissCancellationAlert, createRecurringBooking, cancelBookingSeries, addPlayerToBooking, removePlayerFromBooking, claimBookingSeats } from '../api/bookings';
import { createCourt, updateCourt, deleteCourt } from '../api/courts';
import { uploadGalleryImage, deleteGalleryImage, reorderGalleryImages } from '../api/clubs';
import { removeStaff, createStaffInvite, cancelStaffInvite, resendStaffInvite } from '../api/staff';
import { createPlayer, updatePlayer, deletePlayer, importPlayers } from '../api/players';
import { updateClub as updateClubSettings, updateOperatingHours } from '../api/settings';
import { updateUser, deleteUser } from '../api/superadmin';
import { updateClub as adminUpdateClub } from '../api/superadmin';
import { resendInvite, cancelInvite } from '../api/admin';
import type { SportType, RecurrencePattern, RecurringBookingResult } from '../types';

// ============================================
// Booking Mutations
// ============================================

export function useCreateBooking(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      court_id: string;
      start_at: string;
      duration_minutes?: number;
      guest_id?: string;
      customer_name?: string;
      customer_phone?: string;
      notes?: string;
      players_count?: number;
      additional_players?: Array<{ name: string; phone: string }>;
    }) => createManualBooking(clubId!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useCancelBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => cancelBooking(bookingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useMoveBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, updates }: { bookingId: string; updates: { court_id?: string; start_at?: string } }) =>
      updateBooking(bookingId, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useCheckInBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => checkInBooking(bookingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useSendReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => sendBookingReminder(bookingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useCreateRecurringBooking(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      court_id: string;
      label: string;
      time: string;
      duration_minutes: number;
      start_date: string;
      recurrence: RecurrencePattern;
      guest_id?: string;
      customer_name?: string;
      customer_phone?: string;
      notes?: string;
      players_count?: number;
      skip_dates?: string[];
    }): Promise<RecurringBookingResult> => createRecurringBooking(clubId!, data),
    onSuccess: (result) => {
      if (result.status === 'created') {
        queryClient.invalidateQueries({ queryKey: ['bookings'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      }
    },
  });
}

export function useCancelBookingSeries(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ seriesId, scope, fromDate }: { seriesId: string; scope: 'all' | 'future'; fromDate?: string }) =>
      cancelBookingSeries(clubId!, seriesId, scope, fromDate),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

// ============================================
// Booking Player Mutations
// ============================================

export function useAddPlayerToBooking(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, data }: { bookingId: string; data: { name: string; phone: string; email?: string; seat_number?: number } }) =>
      addPlayerToBooking(clubId!, bookingId, data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['bookingPlayers', variables.bookingId] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useRemovePlayerFromBooking(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, seatNumber, action }: { bookingId: string; seatNumber: number; action: 'empty' | 'reserve' }) =>
      removePlayerFromBooking(clubId!, bookingId, seatNumber, action),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['bookingPlayers', variables.bookingId] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useClaimBookingSeats(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, data }: { bookingId: string; data: { name: string; phone: string; seat_count: number } }) =>
      claimBookingSeats(clubId!, bookingId, data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['bookingPlayers', variables.bookingId] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

// ============================================
// Court Mutations
// ============================================

export function useCreateCourt(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; type: 'INDOOR' | 'OUTDOOR'; sport: SportType }) =>
      createCourt(clubId!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courts'] });
    },
  });
}

export function useUpdateCourt(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ courtId, updates }: { courtId: string; updates: { name?: string; type?: 'INDOOR' | 'OUTDOOR'; is_active?: boolean } }) =>
      updateCourt(clubId!, courtId, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courts'] });
    },
  });
}

export function useDeleteCourt(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (courtId: string) => deleteCourt(clubId!, courtId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courts'] });
    },
  });
}

// ============================================
// Staff Mutations
// ============================================

export function useRemoveStaff(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (staffId: string) => removeStaff(clubId!, staffId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff'] });
    },
  });
}

export function useCreateStaffInvite(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (email: string) => createStaffInvite(clubId!, email),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff'] });
      queryClient.invalidateQueries({ queryKey: ['staff-invites'] });
    },
  });
}

export function useCancelStaffInvite(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: string) => cancelStaffInvite(clubId!, inviteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-invites'] });
    },
  });
}

export function useResendStaffInvite(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: string) => resendStaffInvite(clubId!, inviteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-invites'] });
    },
  });
}

// ============================================
// Player Mutations
// ============================================

export function useCreatePlayer(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; phone: string; level?: number; gender?: string; email?: string; notes?: string }) =>
      createPlayer(clubId!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['players'] });
    },
  });
}

export function useUpdatePlayer(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ playerId, data }: { playerId: string; data: { name?: string; phone?: string; level?: number | null; gender?: string | null; email?: string | null; notes?: string | null } }) =>
      updatePlayer(clubId!, playerId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['players'] });
    },
  });
}

export function useDeletePlayer(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (playerId: string) => deletePlayer(clubId!, playerId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['players'] });
    },
  });
}

export function useImportPlayers(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (players: Array<{ name: string; phone: string; level?: number; gender?: string }>) =>
      importPlayers(clubId!, players),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['players'] });
    },
  });
}

// ============================================
// Settings Mutations
// ============================================

export function useUpdateClubSettings(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (updates: Record<string, unknown>) => updateClubSettings(clubId!, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['club-details'] });
    },
  });
}

export function useUpdateOperatingHours(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (hours: Array<{ weekday: number; open_time: string; close_time: string }>) =>
      updateOperatingHours(clubId!, hours),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hours'] });
    },
  });
}

// ============================================
// Admin Mutations
// ============================================

export function useAdminUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, updates }: { userId: string; updates: Record<string, unknown> }) =>
      updateUser(userId, updates as any),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });
}

export function useAdminDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => deleteUser(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });
}

export function useAdminUpdateClub() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ clubId, updates }: { clubId: string; updates: Record<string, unknown> }) =>
      adminUpdateClub(clubId, updates as any),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-clubs'] });
    },
  });
}

export function useResendClubOwnerInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => resendInvite(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-invites'] });
    },
  });
}

export function useCancelClubOwnerInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => cancelInvite(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-invites'] });
    },
  });
}

export function useDismissCancellationAlert(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => dismissCancellationAlert(clubId!, bookingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cancellation-alerts', clubId] });
    },
  });
}

// ============================================
// Gallery
// ============================================

export function useUploadGalleryImage(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => uploadGalleryImage(clubId!, file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gallery', clubId] });
    },
  });
}

export function useDeleteGalleryImage(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (imageId: string) => deleteGalleryImage(clubId!, imageId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gallery', clubId] });
    },
  });
}

export function useReorderGallery(clubId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (imageIds: string[]) => reorderGalleryImages(clubId!, imageIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gallery', clubId] });
    },
  });
}
