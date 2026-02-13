import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Avatar, Button } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface BookingsScreenProps {
  navigation: any;
}

// Mock data
const bookings = [
  {
    id: '1',
    court: 'Court 1',
    date: 'Today',
    time: '10:00 - 11:00',
    customer: 'Carlos Rodriguez',
    email: 'carlos@email.com',
    status: 'confirmed',
    amount: 24,
    players: 4,
  },
  {
    id: '2',
    court: 'Court 2',
    date: 'Today',
    time: '10:00 - 11:30',
    customer: 'Maria Santos',
    email: 'maria@email.com',
    status: 'confirmed',
    amount: 36,
    players: 4,
  },
  {
    id: '3',
    court: 'Court 1',
    date: 'Today',
    time: '11:00 - 12:00',
    customer: 'David Martinez',
    email: 'david@email.com',
    status: 'pending',
    amount: 24,
    players: 2,
  },
  {
    id: '4',
    court: 'Court 4',
    date: 'Today',
    time: '14:00 - 15:00',
    customer: 'Elena Garcia',
    email: 'elena@email.com',
    status: 'confirmed',
    amount: 20,
    players: 4,
  },
  {
    id: '5',
    court: 'Court 2',
    date: 'Tomorrow',
    time: '09:00 - 10:00',
    customer: 'Miguel Lopez',
    email: 'miguel@email.com',
    status: 'confirmed',
    amount: 24,
    players: 4,
  },
];

type FilterType = 'all' | 'confirmed' | 'pending' | 'cancelled';

export const BookingsScreen: React.FC<BookingsScreenProps> = ({ navigation }) => {
  const [selectedFilter, setSelectedFilter] = useState<FilterType>('all');
  const [selectedDate, setSelectedDate] = useState('Today');

  const dates = ['Today', 'Tomorrow', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const filters: { value: FilterType; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'pending', label: 'Pending' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  const filteredBookings = bookings.filter((b) => {
    if (selectedFilter === 'all') return b.date === selectedDate;
    return b.status === selectedFilter && b.date === selectedDate;
  });

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Bookings</Text>
        <TouchableOpacity style={styles.exportButton}>
          <Ionicons name="download-outline" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Date Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dateContainer}
      >
        {dates.map((date) => (
          <TouchableOpacity
            key={date}
            style={[
              styles.dateChip,
              selectedDate === date && styles.dateChipActive,
            ]}
            onPress={() => setSelectedDate(date)}
          >
            <Text
              style={[
                styles.dateChipText,
                selectedDate === date && styles.dateChipTextActive,
              ]}
            >
              {date}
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
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.resultsCount}>
          {filteredBookings.length} bookings
        </Text>

        {filteredBookings.map((booking) => (
          <Card key={booking.id} style={styles.bookingCard} onPress={() => {}}>
            <View style={styles.bookingHeader}>
              <View style={styles.bookingTime}>
                <Text style={styles.timeText}>{booking.time}</Text>
                <Text style={styles.courtText}>{booking.court}</Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  booking.status === 'confirmed'
                    ? styles.statusConfirmed
                    : booking.status === 'pending'
                    ? styles.statusPending
                    : styles.statusCancelled,
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    booking.status === 'confirmed'
                      ? styles.statusConfirmedText
                      : booking.status === 'pending'
                      ? styles.statusPendingText
                      : styles.statusCancelledText,
                  ]}
                >
                  {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                </Text>
              </View>
            </View>

            <View style={styles.customerSection}>
              <Avatar name={booking.customer} size="medium" />
              <View style={styles.customerInfo}>
                <Text style={styles.customerName}>{booking.customer}</Text>
                <Text style={styles.customerEmail}>{booking.email}</Text>
              </View>
            </View>

            <View style={styles.bookingDetails}>
              <View style={styles.detailItem}>
                <Ionicons name="people-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.detailText}>{booking.players} players</Text>
              </View>
              <View style={styles.detailItem}>
                <Ionicons name="cash-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.detailText}>{booking.amount}</Text>
              </View>
            </View>

            {booking.status === 'pending' && (
              <View style={styles.bookingActions}>
                <Button
                  title="Decline"
                  onPress={() => {}}
                  variant="outline"
                  size="small"
                  style={styles.declineButton}
                />
                <Button
                  title="Confirm"
                  onPress={() => {}}
                  variant="primary"
                  size="small"
                  style={styles.confirmButton}
                />
              </View>
            )}
          </Card>
        ))}

        {filteredBookings.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={48} color={colors.textTertiary} />
            <Text style={styles.emptyTitle}>No bookings</Text>
            <Text style={styles.emptySubtitle}>
              No {selectedFilter !== 'all' ? selectedFilter : ''} bookings for{' '}
              {selectedDate.toLowerCase()}
            </Text>
          </View>
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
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
  exportButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  dateChip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dateChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dateChipText: {
    ...typography.bodySmall,
    fontWeight: '500',
    color: colors.textSecondary,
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
    backgroundColor: '#DCFCE7',
  },
  statusPending: {
    backgroundColor: '#FEF3C7',
  },
  statusCancelled: {
    backgroundColor: '#FEE2E2',
  },
  statusText: {
    ...typography.caption,
    fontWeight: '500',
  },
  statusConfirmedText: {
    color: '#166534',
  },
  statusPendingText: {
    color: '#92400E',
  },
  statusCancelledText: {
    color: '#991B1B',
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
  customerEmail: {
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
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  declineButton: {
    flex: 1,
  },
  confirmButton: {
    flex: 1,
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
