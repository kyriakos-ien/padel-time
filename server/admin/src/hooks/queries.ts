import { useQuery } from '@tanstack/react-query';
import { getCourts } from '../api/courts';
import { getGalleryImages } from '../api/clubs';
import { getOperatingHours, getClubDetails, getPricingRules } from '../api/settings';
import { getCalendarBookings, getWeekBookings, getDashboardStats, getCancellationAlerts, getBookingPlayers } from '../api/bookings';
import { getStaff, getStaffInvites } from '../api/staff';
import { getPlayers, getPlayerHistory } from '../api/players';
import { getRevenue, getPayouts, type RevenueParams } from '../api/revenue';
import { getPendingInvites } from '../api/admin';
import { listUsers, listClubs, getPlatformStats } from '../api/superadmin';
import type { UserRole, DashboardPeriod } from '../types';

// Cache time presets
const STATIC_CACHE = { staleTime: 5 * 60 * 1000, gcTime: 10 * 60 * 1000 }; // courts, hours
const VOLATILE_CACHE = { staleTime: 30 * 1000, refetchOnWindowFocus: true }; // bookings, dashboard — refetch when user returns to tab
const ADMIN_CACHE = { staleTime: 60 * 1000 }; // admin data

// ============================================
// Club Data (replaces clubData store)
// ============================================

export function useClubCourts(clubId: string | undefined) {
  return useQuery({
    queryKey: ['courts', clubId],
    queryFn: () => getCourts(clubId!),
    enabled: !!clubId,
    ...STATIC_CACHE,
  });
}

export function useOperatingHours(clubId: string | undefined) {
  return useQuery({
    queryKey: ['hours', clubId],
    queryFn: () => getOperatingHours(clubId!),
    enabled: !!clubId,
    ...STATIC_CACHE,
  });
}

export function useClubDetails(clubId: string | undefined) {
  return useQuery({
    queryKey: ['club-details', clubId],
    queryFn: () => getClubDetails(clubId!),
    enabled: !!clubId,
    ...STATIC_CACHE,
  });
}

export function usePricingRules(clubId: string | undefined) {
  return useQuery({
    queryKey: ['pricing', clubId],
    queryFn: () => getPricingRules(clubId!),
    enabled: !!clubId,
    ...STATIC_CACHE,
  });
}

// ============================================
// Calendar
// ============================================

export function useCalendarBookings(clubId: string | undefined, date: string, timezone?: string) {
  return useQuery({
    queryKey: ['bookings', clubId, date],
    queryFn: () => getCalendarBookings(clubId!, date, timezone),
    enabled: !!clubId,
    ...VOLATILE_CACHE,
  });
}

export function useWeekBookings(clubId: string | undefined, fromDate: string, toDate: string, timezone?: string) {
  return useQuery({
    queryKey: ['bookings-week', clubId, fromDate, toDate],
    queryFn: () => getWeekBookings(clubId!, fromDate, toDate, timezone),
    enabled: !!clubId,
    ...VOLATILE_CACHE,
  });
}

// ============================================
// Booking Players
// ============================================

export function useBookingPlayers(clubId: string | undefined, bookingId: string | undefined) {
  return useQuery({
    queryKey: ['bookingPlayers', bookingId],
    queryFn: () => getBookingPlayers(clubId!, bookingId!),
    enabled: !!clubId && !!bookingId,
    ...VOLATILE_CACHE,
  });
}

// ============================================
// Dashboard
// ============================================

export function useDashboardStats(clubId: string | undefined, period: DashboardPeriod = 'month') {
  return useQuery({
    queryKey: ['dashboard', clubId, period],
    queryFn: () => getDashboardStats(clubId!, period),
    enabled: !!clubId,
    ...VOLATILE_CACHE,
  });
}

export function usePendingInvites(enabled: boolean) {
  return useQuery({
    queryKey: ['pending-invites'],
    queryFn: () => getPendingInvites(),
    enabled,
    ...ADMIN_CACHE,
  });
}

// ============================================
// Staff
// ============================================

export function useStaff(clubId: string | undefined) {
  return useQuery({
    queryKey: ['staff', clubId],
    queryFn: () => getStaff(clubId!),
    enabled: !!clubId,
    ...VOLATILE_CACHE,
  });
}

export function useStaffInvites(clubId: string | undefined) {
  return useQuery({
    queryKey: ['staff-invites', clubId],
    queryFn: () => getStaffInvites(clubId!),
    enabled: !!clubId,
    ...VOLATILE_CACHE,
  });
}

// ============================================
// Players
// ============================================

interface PlayerFilters {
  search?: string;
  level?: number;
  gender?: string;
  page?: number;
  limit?: number;
}

export function usePlayers(clubId: string | undefined, filters: PlayerFilters) {
  return useQuery({
    queryKey: ['players', clubId, filters],
    queryFn: () => getPlayers(clubId!, filters),
    enabled: !!clubId,
    ...VOLATILE_CACHE,
  });
}

// ============================================
// Player History
// ============================================

export function usePlayerHistory(clubId: string | undefined, guestId: string | undefined, page: number = 1) {
  return useQuery({
    queryKey: ['player-history', clubId, guestId, page],
    queryFn: () => getPlayerHistory(clubId!, guestId!, page),
    enabled: !!clubId && !!guestId,
    ...VOLATILE_CACHE,
  });
}

// ============================================
// Revenue
// ============================================

export function useRevenueData(clubId: string | undefined, params: RevenueParams, enabled: boolean) {
  return useQuery({
    queryKey: ['revenue', clubId, params],
    queryFn: () => getRevenue(clubId!, { ...params, detailed: true }),
    enabled: enabled && !!clubId,
    ...VOLATILE_CACHE,
  });
}

export function usePayouts(clubId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['payouts', clubId],
    queryFn: () => getPayouts(clubId!),
    enabled: enabled && !!clubId,
    ...VOLATILE_CACHE,
  });
}

// ============================================
// Admin
// ============================================

interface AdminUsersParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: UserRole | '';
}

export function useAdminUsers(params: AdminUsersParams) {
  return useQuery({
    queryKey: ['admin-users', params],
    queryFn: () => listUsers(params),
    ...ADMIN_CACHE,
  });
}

interface AdminClubsParams {
  page?: number;
  limit?: number;
  search?: string;
}

export function useAdminClubs(params: AdminClubsParams) {
  return useQuery({
    queryKey: ['admin-clubs', params],
    queryFn: () => listClubs(params),
    ...ADMIN_CACHE,
  });
}

export function useAdminStats() {
  return useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => getPlatformStats(),
    ...ADMIN_CACHE,
  });
}

// ============================================
// Cancellation Alerts
// ============================================

export function useCancellationAlerts(clubId: string | undefined) {
  return useQuery({
    queryKey: ['cancellation-alerts', clubId],
    queryFn: () => getCancellationAlerts(clubId!),
    enabled: !!clubId,
    ...VOLATILE_CACHE,
  });
}

// ============================================
// Gallery
// ============================================

export function useClubGallery(clubId: string | undefined) {
  return useQuery({
    queryKey: ['gallery', clubId],
    queryFn: () => getGalleryImages(clubId!),
    enabled: !!clubId,
    ...STATIC_CACHE,
  });
}
