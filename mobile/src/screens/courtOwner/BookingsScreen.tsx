import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Avatar } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { useClubOwner } from '../../contexts/ClubOwnerContext';
import { clubOwnerApi, getErrorMessage } from '../../services/api';
import type { ClubOwnerBooking } from '../../services/api/clubOwner';

interface BookingsScreenProps {
  navigation: any;
}

type FilterType = 'all' | 'CONFIRMED' | 'PENDING_PAYMENT' | 'CANCELLED';

function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function generateDateChips(): { label: string; dayNum: string; date: string }[] {
  const chips: { label: string; dayNum: string; date: string }[] = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const dateStr = formatLocalDate(d);
    const dayNum = String(d.getDate());
    const label = i === 0 ? 'Today' : i === 1 ? 'Tmrw' : dayNames[d.getDay()];
    chips.push({ label, dayNum, date: dateStr });
  }
  return chips;
}

function formatTime(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function getCustomerName(booking: ClubOwnerBooking): string {
  if (booking.user) return `${booking.user.first_name} ${booking.user.last_name}`;
  if (booking.guest) return booking.guest.name;
  return 'Unknown';
}

function getStatusLabel(status: string): string {
  switch (status) {
    case 'CONFIRMED': return 'Confirmed';
    case 'PENDING_PAYMENT': return 'Pending';
    case 'CANCELLED': return 'Cancelled';
    case 'EXPIRED': return 'Expired';
    case 'REFUNDED': return 'Refunded';
    default: return status;
  }
}

export const BookingsScreen: React.FC<BookingsScreenProps> = ({ navigation }) => {
  const { clubId, loading: clubLoading } = useClubOwner();
  const [bookings, setBookings] = useState<ClubOwnerBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<FilterType>('all');
  const [cancelling, setCancelling] = useState<string | null>(null);

  const dateChips = useMemo(() => generateDateChips(), []);
  const [selectedDate, setSelectedDate] = useState(dateChips[0].date);

  const filters: { value: FilterType; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'CONFIRMED', label: 'Confirmed' },
    { value: 'PENDING_PAYMENT', label: 'Pending' },
    { value: 'CANCELLED', label: 'Cancelled' },
  ];

  const fetchBookings = useCallback(async (signal?: AbortSignal) => {
    if (!clubId) return;
    try {
      const params: { from: string; to: string; status?: string } = {
        from: selectedDate,
        to: selectedDate,
      };
      if (selectedFilter !== 'all') {
        params.status = selectedFilter;
      }
      const data = await clubOwnerApi.getBookings(clubId, params, { signal });
      setBookings(data);
      setError(null);
    } catch (err: any) {
      if (err?.name === 'CanceledError' || signal?.aborted) return;
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clubId, selectedDate, selectedFilter]);

  useEffect(() => {
    if (!clubId) return;
    const controller = new AbortController();
    setLoading(true);
    fetchBookings(controller.signal);
    return () => controller.abort();
  }, [clubId, fetchBookings]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchBookings();
  }, [fetchBookings]);

  const handleCancel = (booking: ClubOwnerBooking) => {
    Alert.alert(
      'Cancel Booking',
      `Cancel ${getCustomerName(booking)}'s booking at ${formatTime(booking.start_at)}?`,
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Cancel Booking',
          style: 'destructive',
          onPress: async () => {
            setCancelling(booking.id);
            try {
              await clubOwnerApi.cancelBooking(booking.id);
              setBookings(prev =>
                prev.map(b => b.id === booking.id ? { ...b, status: 'CANCELLED' as const } : b)
              );
            } catch (err: any) {
              Alert.alert('Error', getErrorMessage(err));
            } finally {
              setCancelling(null);
            }
          },
        },
      ]
    );
  };

  if (clubLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!clubId) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.textTertiary} />
          <Text style={styles.errorText}>No club found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Bookings</Text>
      </View>

      {/* Date Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dateContainer}
      >
        {dateChips.map((chip) => (
          <TouchableOpacity
            key={chip.date}
            style={[
              styles.dateChip,
              selectedDate === chip.date && styles.dateChipActive,
            ]}
            onPress={() => setSelectedDate(chip.date)}
          >
            <Text
              style={[
                styles.dateChipLabel,
                selectedDate === chip.date && styles.dateChipTextActive,
              ]}
            >
              {chip.label}
            </Text>
            <Text
              style={[
                styles.dateChipNum,
                selectedDate === chip.date && styles.dateChipTextActive,
              ]}
            >
              {chip.dayNum}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Filters */}
      <View style={styles.filtersContainer}>
        {filters.map((filter) => (
          <TouchableOpacity
            key={filter.value}
            style={[
              styles.filterChip,
              selectedFilter === filter.value && styles.filterChipActive,
            ]}
            onPress={() => setSelectedFilter(filter.value)}
          >
            <Text
              style={[
                styles.filterChipText,
                selectedFilter === filter.value && styles.filterChipTextActive,
              ]}
            >
              {filter.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Bookings List */}
      {loading && !refreshing ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error && bookings.length === 0 ? (
        <View style={styles.centered}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.textTertiary} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
        >
          <Text style={styles.resultsCount}>
            {bookings.length} booking{bookings.length !== 1 ? 's' : ''}
          </Text>

          {bookings.map((booking) => {
            const customerName = getCustomerName(booking);
            const timeRange = `${formatTime(booking.start_at)} - ${formatTime(booking.end_at)}`;
            const statusKey = booking.status.toLowerCase();
            const canCancel = booking.status === 'CONFIRMED' || booking.status === 'PENDING_PAYMENT';

            return (
              <Card key={booking.id} style={styles.bookingCard}>
                <View style={styles.bookingHeader}>
                  <View style={styles.bookingTime}>
                    <Text style={styles.timeText}>{timeRange}</Text>
                    <Text style={styles.courtText}>{booking.court.name}</Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      statusKey === 'confirmed'
                        ? styles.statusConfirmed
                        : statusKey === 'pending_payment'
                        ? styles.statusPending
                        : styles.statusCancelled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        statusKey === 'confirmed'
                          ? styles.statusConfirmedText
                          : statusKey === 'pending_payment'
                          ? styles.statusPendingText
                          : styles.statusCancelledText,
                      ]}
                    >
                      {getStatusLabel(booking.status)}
                    </Text>
                  </View>
                </View>

                <View style={styles.customerSection}>
                  <Avatar name={customerName} size="medium" />
                  <View style={styles.customerInfo}>
                    <Text style={styles.customerName}>{customerName}</Text>
                    {booking.guest?.phone && (
                      <Text style={styles.customerPhone}>{booking.guest.phone}</Text>
                    )}
                  </View>
                </View>

                <View style={styles.bookingDetails}>
                  {booking.players_count && (
                    <View style={styles.detailItem}>
                      <Ionicons name="people-outline" size={16} color={colors.textSecondary} />
                      <Text style={styles.detailText}>{booking.players_count} players</Text>
                    </View>
                  )}
                  <View style={styles.detailItem}>
                    <Ionicons name="cash-outline" size={16} color={colors.textSecondary} />
                    <Text style={styles.detailText}>
                      {'\u20AC'}{(booking.price_total / 100).toFixed(2)}
                    </Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Ionicons name="document-text-outline" size={16} color={colors.textSecondary} />
                    <Text style={styles.detailText}>
                      {booking.type === 'MANUAL' ? 'Walk-in' : booking.type === 'PUBLIC_EVENT' ? 'Event' : 'Online'}
                    </Text>
                  </View>
                </View>

                {canCancel && (
                  <View style={styles.bookingActions}>
                    <TouchableOpacity
                      style={styles.cancelButton}
                      onPress={() => handleCancel(booking)}
                      disabled={cancelling === booking.id}
                    >
                      {cancelling === booking.id ? (
                        <ActivityIndicator size="small" color={colors.error} />
                      ) : (
                        <>
                          <Ionicons name="close-circle-outline" size={18} color={colors.error} />
                          <Text style={styles.cancelButtonText}>Cancel</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </Card>
            );
          })}

          {bookings.length === 0 && (
            <View style={styles.emptyState}>
              <Ionicons name="calendar-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.emptyTitle}>No bookings</Text>
              <Text style={styles.emptySubtitle}>
                No {selectedFilter !== 'all' ? getStatusLabel(selectedFilter).toLowerCase() : ''} bookings for this day
              </Text>
            </View>
          )}

          <View style={styles.bottomPadding} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  errorText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
  },
  retryText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textInverse,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: {
    ...typography.h2,
    color: colors.text,
  },
  dateContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  dateChip: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    minWidth: 52,
  },
  dateChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dateChipLabel: {
    ...typography.caption,
    fontWeight: '500',
    color: colors.textSecondary,
    marginBottom: 2,
  },
  dateChipNum: {
    ...typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  dateChipTextActive: {
    color: colors.textInverse,
  },
  filtersContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  filterChip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundSecondary,
  },
  filterChipActive: {
    backgroundColor: colors.text,
  },
  filterChipText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.textInverse,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  resultsCount: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  bookingCard: {
    marginBottom: spacing.md,
  },
  bookingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  bookingTime: {},
  timeText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  courtText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  statusBadge: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
  },
  statusConfirmed: {
    backgroundColor: colors.successLight,
  },
  statusPending: {
    backgroundColor: colors.warningLight,
  },
  statusCancelled: {
    backgroundColor: colors.errorLight,
  },
  statusText: {
    ...typography.caption,
    fontWeight: '500',
  },
  statusConfirmedText: {
    color: colors.successDark,
  },
  statusPendingText: {
    color: colors.warningDark,
  },
  statusCancelledText: {
    color: colors.errorDark,
  },
  customerSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  customerInfo: {
    marginLeft: spacing.md,
  },
  customerName: {
    ...typography.body,
    fontWeight: '500',
    color: colors.text,
  },
  customerPhone: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  bookingDetails: {
    flexDirection: 'row',
    gap: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  detailText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  bookingActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.error,
  },
  cancelButtonText: {
    ...typography.bodySmall,
    fontWeight: '500',
    color: colors.error,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyTitle: {
    ...typography.h3,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  emptySubtitle: {
    ...typography.body,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
