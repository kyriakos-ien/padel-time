import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Section } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { useClubOwner } from '../../contexts/ClubOwnerContext';
import { clubOwnerApi, getErrorMessage } from '../../services/api';
import type { DashboardStats } from '../../services/api/clubOwner';

interface DashboardScreenProps {
  navigation: any;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function formatTime(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  navigation,
}) => {
  const { club, clubId, loading: clubLoading } = useClubOwner();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async (signal?: AbortSignal) => {
    if (!clubId) return;
    try {
      const data = await clubOwnerApi.getDashboardStats(clubId, 'today', { signal });
      setStats(data);
      setError(null);
    } catch (err: any) {
      if (err?.name === 'CanceledError' || signal?.aborted) return;
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clubId]);

  useEffect(() => {
    if (!clubId) return;
    const controller = new AbortController();
    setLoading(true);
    fetchStats(controller.signal);
    return () => controller.abort();
  }, [clubId, fetchStats]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchStats();
  }, [fetchStats]);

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
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{getGreeting()}</Text>
            <Text style={styles.venueName}>{club?.name || 'Your Club'}</Text>
          </View>
          <TouchableOpacity style={styles.notificationButton}>
            <Ionicons name="notifications-outline" size={24} color={colors.text} />
            <View style={styles.notificationBadge} />
          </TouchableOpacity>
        </View>

        {loading && !refreshing ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : error && !stats ? (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle-outline" size={48} color={colors.textTertiary} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Stats Grid */}
            <View style={styles.statsGrid}>
              <View style={styles.statCell}>
                <Card style={styles.statCard}>
                  <View style={[styles.statIcon, { backgroundColor: colors.primary + '15' }]}>
                    <Ionicons name="calendar" size={24} color={colors.primary} />
                  </View>
                  <Text style={styles.statValue}>{stats?.bookings_today ?? 0}</Text>
                  <Text style={styles.statLabel}>Today's Bookings</Text>
                </Card>
              </View>

              <View style={styles.statCell}>
                <Card style={styles.statCard}>
                  <View style={[styles.statIcon, { backgroundColor: colors.secondary + '15' }]}>
                    <Ionicons name="cash" size={24} color={colors.secondary} />
                  </View>
                  <Text style={styles.statValue}>
                    {'\u20AC'}{((stats?.revenue_today ?? 0) / 100).toFixed(0)}
                  </Text>
                  <Text style={styles.statLabel}>Revenue Today</Text>
                </Card>
              </View>

              <View style={styles.statCell}>
                <Card style={styles.statCard}>
                  <View style={[styles.statIcon, { backgroundColor: colors.warningLight }]}>
                    <Ionicons name="pie-chart" size={24} color={colors.warning} />
                  </View>
                  <Text style={styles.statValue}>{stats?.utilization_today ?? 0}%</Text>
                  <Text style={styles.statLabel}>Occupancy Rate</Text>
                </Card>
              </View>

              <View style={styles.statCell}>
                <Card style={styles.statCard}>
                  <View style={[styles.statIcon, { backgroundColor: colors.accentLight }]}>
                    <Ionicons name="trending-up" size={24} color={colors.accent} />
                  </View>
                  <Text style={styles.statValue}>
                    {stats?.peak_time ?? '-'}
                  </Text>
                  <Text style={styles.statLabel}>Peak Time</Text>
                </Card>
              </View>
            </View>

            {/* Upcoming Bookings */}
            {stats?.upcoming_bookings && stats.upcoming_bookings.length > 0 && (
              <Section
                title="Upcoming Bookings"
                actionLabel="View all"
                onAction={() => navigation.navigate('Bookings')}
                style={styles.section}
              >
                {stats.upcoming_bookings.map((booking) => (
                  <Card key={booking.id} style={styles.bookingCard}>
                    <View style={styles.bookingHeader}>
                      <View style={styles.bookingInfo}>
                        <Text style={styles.bookingCourt}>{booking.court_name}</Text>
                        <View style={styles.bookingTime}>
                          <Ionicons
                            name="time-outline"
                            size={14}
                            color={colors.textSecondary}
                          />
                          <Text style={styles.bookingTimeText}>
                            {formatTime(booking.start_at)} - {formatTime(booking.end_at)}
                          </Text>
                        </View>
                      </View>
                    </View>
                    <View style={styles.customerInfo}>
                      <Ionicons name="person-outline" size={16} color={colors.textSecondary} />
                      <Text style={styles.customerName}>{booking.customer_name}</Text>
                    </View>
                  </Card>
                ))}
              </Section>
            )}

            {/* Most Popular Court */}
            {stats?.most_popular_court && (
              <Section title="Insights" style={styles.section}>
                <Card style={styles.insightCard}>
                  <View style={styles.insightRow}>
                    <Ionicons name="trophy-outline" size={20} color={colors.primary} />
                    <Text style={styles.insightText}>
                      Most popular: <Text style={styles.insightBold}>{stats.most_popular_court.name}</Text> ({stats.most_popular_court.count} bookings)
                    </Text>
                  </View>
                </Card>
              </Section>
            )}
          </>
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
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  loadingContainer: {
    paddingVertical: spacing.xxl * 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    paddingVertical: spacing.xxl * 2,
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
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  statCell: {
    width: '47.5%',
  },
  statCard: {
    // Card base already provides padding: spacing.md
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
  customerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  customerName: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  insightCard: {
    marginBottom: spacing.sm,
  },
  insightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  insightText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    flex: 1,
  },
  insightBold: {
    fontWeight: '600',
    color: colors.text,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
