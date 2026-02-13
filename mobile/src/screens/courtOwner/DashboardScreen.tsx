import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Section } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface DashboardScreenProps {
  navigation: any;
}

// Mock data
const stats = {
  todayBookings: 12,
  totalRevenue: 2480,
  occupancyRate: 78,
  pendingBookings: 3,
};

const upcomingBookings = [
  {
    id: '1',
    court: 'Court 1',
    time: '10:00 - 11:00',
    customer: 'Carlos Rodriguez',
    status: 'confirmed',
  },
  {
    id: '2',
    court: 'Court 2',
    time: '10:00 - 11:30',
    customer: 'Maria Santos',
    status: 'confirmed',
  },
  {
    id: '3',
    court: 'Court 1',
    time: '11:00 - 12:00',
    customer: 'David Martinez',
    status: 'pending',
  },
];

const quickActions = [
  { icon: 'add-circle', label: 'New Booking', color: colors.primary },
  { icon: 'calendar', label: 'Schedule', color: colors.secondary },
  { icon: 'time', label: 'Block Time', color: '#F59E0B' },
  { icon: 'megaphone', label: 'Promotion', color: '#8B5CF6' },
];

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  navigation,
}) => {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Good morning</Text>
            <Text style={styles.venueName}>Padel Club Barcelona</Text>
          </View>
          <TouchableOpacity style={styles.notificationButton}>
            <Ionicons name="notifications-outline" size={24} color={colors.text} />
            <View style={styles.notificationBadge} />
          </TouchableOpacity>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <Card style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: colors.primary + '15' }]}>
              <Ionicons name="calendar" size={24} color={colors.primary} />
            </View>
            <Text style={styles.statValue}>{stats.todayBookings}</Text>
            <Text style={styles.statLabel}>Today's Bookings</Text>
          </Card>

          <Card style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: colors.secondary + '15' }]}>
              <Ionicons name="cash" size={24} color={colors.secondary} />
            </View>
            <Text style={styles.statValue}>{stats.totalRevenue}</Text>
            <Text style={styles.statLabel}>Revenue Today</Text>
          </Card>

          <Card style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: '#F59E0B15' }]}>
              <Ionicons name="pie-chart" size={24} color="#F59E0B" />
            </View>
            <Text style={styles.statValue}>{stats.occupancyRate}%</Text>
            <Text style={styles.statLabel}>Occupancy Rate</Text>
          </Card>

          <Card style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: '#EF444415' }]}>
              <Ionicons name="hourglass" size={24} color="#EF4444" />
            </View>
            <Text style={styles.statValue}>{stats.pendingBookings}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </Card>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActionsContainer}>
          {quickActions.map((action) => (
            <TouchableOpacity key={action.label} style={styles.quickAction}>
              <View
                style={[styles.quickActionIcon, { backgroundColor: action.color + '15' }]}
              >
                <Ionicons name={action.icon as any} size={24} color={action.color} />
              </View>
              <Text style={styles.quickActionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Upcoming Bookings */}
        <Section
          title="Upcoming Bookings"
          actionLabel="View all"
          onAction={() => navigation.navigate('Bookings')}
          style={styles.section}
        >
          {upcomingBookings.map((booking) => (
            <Card key={booking.id} style={styles.bookingCard} onPress={() => {}}>
              <View style={styles.bookingHeader}>
                <View style={styles.bookingInfo}>
                  <Text style={styles.bookingCourt}>{booking.court}</Text>
                  <View style={styles.bookingTime}>
                    <Ionicons
                      name="time-outline"
                      size={14}
                      color={colors.textSecondary}
                    />
                    <Text style={styles.bookingTimeText}>{booking.time}</Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    booking.status === 'confirmed'
                      ? styles.statusConfirmed
                      : styles.statusPending,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      booking.status === 'confirmed'
                        ? styles.statusConfirmedText
                        : styles.statusPendingText,
                    ]}
                  >
                    {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                  </Text>
                </View>
              </View>
              <View style={styles.customerInfo}>
                <Ionicons name="person-outline" size={16} color={colors.textSecondary} />
                <Text style={styles.customerName}>{booking.customer}</Text>
              </View>
            </Card>
          ))}
        </Section>

        {/* Court Availability */}
        <Section title="Court Availability" style={styles.section}>
          <Card style={styles.availabilityCard}>
            <View style={styles.courtRow}>
              <Text style={styles.courtLabel}>Court 1</Text>
              <View style={styles.slotIndicators}>
                <View style={[styles.slot, styles.slotOccupied]} />
                <View style={[styles.slot, styles.slotOccupied]} />
                <View style={[styles.slot, styles.slotAvailable]} />
                <View style={[styles.slot, styles.slotAvailable]} />
                <View style={[styles.slot, styles.slotOccupied]} />
                <View style={[styles.slot, styles.slotAvailable]} />
              </View>
            </View>
            <View style={styles.courtRow}>
              <Text style={styles.courtLabel}>Court 2</Text>
              <View style={styles.slotIndicators}>
                <View style={[styles.slot, styles.slotOccupied]} />
                <View style={[styles.slot, styles.slotAvailable]} />
                <View style={[styles.slot, styles.slotAvailable]} />
                <View style={[styles.slot, styles.slotOccupied]} />
                <View style={[styles.slot, styles.slotOccupied]} />
                <View style={[styles.slot, styles.slotAvailable]} />
              </View>
            </View>
            <View style={styles.courtRow}>
              <Text style={styles.courtLabel}>Court 3</Text>
              <View style={styles.slotIndicators}>
                <View style={[styles.slot, styles.slotAvailable]} />
                <View style={[styles.slot, styles.slotAvailable]} />
                <View style={[styles.slot, styles.slotOccupied]} />
                <View style={[styles.slot, styles.slotOccupied]} />
                <View style={[styles.slot, styles.slotAvailable]} />
                <View style={[styles.slot, styles.slotAvailable]} />
              </View>
            </View>
            <View style={styles.legend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, styles.slotAvailable]} />
                <Text style={styles.legendText}>Available</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, styles.slotOccupied]} />
                <Text style={styles.legendText}>Booked</Text>
              </View>
            </View>
          </Card>
        </Section>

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
    paddingBottom: spacing.lg,
  },
  greeting: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  venueName: {
    ...typography.h2,
    color: colors.text,
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.error,
    borderWidth: 2,
    borderColor: colors.backgroundSecondary,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.lg - spacing.xs,
    marginBottom: spacing.md,
  },
  statCard: {
    width: '50%',
    paddingHorizontal: spacing.xs,
    marginBottom: spacing.sm,
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  statValue: {
    ...typography.h2,
    color: colors.text,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  quickActionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
  },
  quickAction: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  quickActionIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionLabel: {
    ...typography.caption,
    color: colors.text,
    fontWeight: '500',
  },
  section: {
    paddingHorizontal: spacing.lg,
  },
  bookingCard: {
    marginBottom: spacing.sm,
  },
  bookingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  bookingInfo: {},
  bookingCourt: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  bookingTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  bookingTimeText: {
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
  customerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  customerName: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  availabilityCard: {
    padding: spacing.md,
  },
  courtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  courtLabel: {
    ...typography.bodySmall,
    fontWeight: '500',
    color: colors.text,
    width: 60,
  },
  slotIndicators: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.xs,
  },
  slot: {
    flex: 1,
    height: 24,
    borderRadius: 4,
  },
  slotAvailable: {
    backgroundColor: '#DCFCE7',
  },
  slotOccupied: {
    backgroundColor: colors.primary,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 2,
  },
  legendText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
