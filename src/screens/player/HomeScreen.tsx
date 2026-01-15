import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Section, Avatar, SkillBadge } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { discoveryApi } from '../../services/api/discovery';
import { eventsApi } from '../../services/api/events';
import { Club, GameEvent } from '../../services/api/types';

interface HomeScreenProps {
  navigation: any;
}

// Helper to format date for display
const formatEventDate = (dateString: string): string => {
  const date = new Date(dateString);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (date.toDateString() === today.toDateString()) {
    return 'Today';
  } else if (date.toDateString() === tomorrow.toDateString()) {
    return 'Tomorrow';
  } else {
    return date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
  }
};

const formatEventTime = (dateString: string): string => {
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
};

// Map numeric level to skill level badge
const levelToSkillBadge = (level: number): 'beginner' | 'intermediate' | 'advanced' | 'professional' => {
  if (level <= 3) return 'beginner';
  if (level <= 5) return 'intermediate';
  if (level <= 8) return 'advanced';
  return 'professional';
};

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const { user } = useAuth();
  const [nearbyCourts, setNearbyCourts] = useState<Club[]>([]);
  const [openMatches, setOpenMatches] = useState<GameEvent[]>([]);
  const [myEvents, setMyEvents] = useState<GameEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      // Use default location (Athens center) if no location available
      const lat = 37.9838;
      const lng = 23.7275;

      const [clubs, events, userEvents] = await Promise.all([
        discoveryApi.getNearbyClubs({ lat, lng, radius_km: 20 }),
        eventsApi.getOpenEvents({ lat, lng, radius_km: 20 }),
        eventsApi.getMyEvents().catch(() => []), // Might fail if not authenticated
      ]);

      setNearbyCourts(clubs.slice(0, 5)); // Limit to 5 for home screen
      setOpenMatches(events.slice(0, 5));
      setMyEvents(userEvents.filter((e: GameEvent) => e.status === 'OPEN' || e.status === 'FULL'));
    } catch (error) {
      console.error('Failed to fetch home data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, [fetchData]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{getGreeting()}</Text>
            <Text style={styles.userName}>{user?.first_name || 'Player'}</Text>
          </View>
          <TouchableOpacity style={styles.notificationButton}>
            <Ionicons name="notifications-outline" size={24} color={colors.text} />
            <View style={styles.notificationBadge} />
          </TouchableOpacity>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <QuickActionButton
            icon="search"
            label="Find Match"
            onPress={() => navigation.navigate('FindPlayers')}
          />
          <QuickActionButton
            icon="calendar"
            label="Book Court"
            onPress={() => navigation.navigate('Courts')}
          />
        </View>

        {/* My Upcoming Matches */}
        {myEvents.length > 0 && (
          <Section
            title="My Upcoming Matches"
            actionLabel="See all"
            onAction={() => {}}
            style={styles.section}
          >
            {myEvents.map((event) => {
              const spotsLeft = event.slots_total - event.slots_filled;
              const startTime = event.slot?.start_at || '';
              return (
                <Card
                  key={event.id}
                  style={styles.matchCard}
                  onPress={() => navigation.navigate('MatchDetail', { matchId: event.id })}
                >
                  <View style={styles.matchHeader}>
                    <View style={styles.matchInfo}>
                      <Text style={styles.matchCourt}>{event.club?.name || 'Club'}</Text>
                      <View style={styles.matchTime}>
                        <Ionicons
                          name="time-outline"
                          size={14}
                          color={colors.textSecondary}
                        />
                        <Text style={styles.matchTimeText}>
                          {startTime ? `${formatEventDate(startTime)} at ${formatEventTime(startTime)}` : 'TBD'}
                        </Text>
                      </View>
                    </View>
                    {spotsLeft > 0 && (
                      <View style={styles.playersNeeded}>
                        <Text style={styles.playersNeededText}>
                          {spotsLeft} {spotsLeft === 1 ? 'spot' : 'spots'} left
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.matchPlayers}>
                    <View style={styles.playerAvatars}>
                      {event.participants?.slice(0, 4).map((participant, index) => (
                        <View
                          key={participant.id}
                          style={[styles.playerAvatar, { marginLeft: index > 0 ? -10 : 0 }]}
                        >
                          <Avatar
                            name={participant.user?.first_name || 'Player'}
                            size="small"
                          />
                        </View>
                      ))}
                    </View>
                    <Text style={styles.playerNames}>
                      {event.participants?.map(p => p.user?.first_name || 'Player').join(', ') || 'No players yet'}
                    </Text>
                  </View>
                </Card>
              );
            })}
          </Section>
        )}

        {/* Nearby Courts */}
        <Section
          title="Nearby Courts"
          actionLabel="View all"
          onAction={() => navigation.navigate('Courts')}
          style={styles.section}
        >
          {nearbyCourts.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.courtsScroll}
            >
              {nearbyCourts.map((club) => (
                <Card
                  key={club.id}
                  style={styles.courtCard}
                  onPress={() => navigation.navigate('CourtDetail', { clubId: club.id })}
                >
                  <View style={styles.courtImage}>
                    <Ionicons name="tennisball" size={32} color={colors.textTertiary} />
                  </View>
                  <Text style={styles.courtName} numberOfLines={1}>{club.name}</Text>
                  <View style={styles.courtDetails}>
                    <View style={styles.courtLocation}>
                      <Ionicons name="location-outline" size={12} color={colors.textSecondary} />
                      <Text style={styles.courtCity} numberOfLines={1}>{club.city}</Text>
                    </View>
                    {club.distance_km !== undefined && (
                      <Text style={styles.courtDistance}>{club.distance_km.toFixed(1)} km</Text>
                    )}
                  </View>
                </Card>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>No courts found nearby</Text>
            </View>
          )}
        </Section>

        {/* Open Matches */}
        <Section
          title="Open Matches"
          actionLabel="See all"
          onAction={() => navigation.navigate('FindPlayers')}
          style={styles.section}
        >
          {openMatches.length > 0 ? (
            openMatches.map((event) => {
              const spotsLeft = event.slots_total - event.slots_filled;
              const startTime = event.slot?.start_at || '';
              return (
                <Card
                  key={event.id}
                  style={styles.openMatchCard}
                  onPress={() => navigation.navigate('MatchDetail', { matchId: event.id })}
                >
                  <View style={styles.openMatchHeader}>
                    <View style={styles.openMatchInfo}>
                      <Text style={styles.openMatchCourt}>{event.club?.name || 'Club'}</Text>
                      <View style={styles.openMatchTime}>
                        <Ionicons
                          name="time-outline"
                          size={14}
                          color={colors.textSecondary}
                        />
                        <Text style={styles.openMatchTimeText}>
                          {startTime ? `${formatEventDate(startTime)} at ${formatEventTime(startTime)}` : 'TBD'}
                        </Text>
                      </View>
                    </View>
                    <SkillBadge level={levelToSkillBadge(event.required_level)} />
                  </View>
                  <View style={styles.openMatchFooter}>
                    <View style={styles.openMatchSpots}>
                      <View style={styles.spotsIndicator}>
                        {[...Array(event.slots_total)].map((_, i) => (
                          <View
                            key={i}
                            style={[
                              styles.spotDot,
                              i < event.slots_filled && styles.spotDotFilled,
                            ]}
                          />
                        ))}
                      </View>
                      <Text style={styles.spotsText}>
                        {spotsLeft} {spotsLeft === 1 ? 'spot' : 'spots'} left
                      </Text>
                    </View>
                    <View style={styles.matchTypeTag}>
                      <Text style={styles.matchTypeText}>
                        {event.match_type === 'COMPETITIVE' ? 'Competitive' : 'Friendly'}
                      </Text>
                    </View>
                  </View>
                </Card>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>No open matches nearby</Text>
              <TouchableOpacity
                style={styles.createMatchButton}
                onPress={() => navigation.navigate('CreateGame')}
              >
                <Text style={styles.createMatchButtonText}>Create a match</Text>
              </TouchableOpacity>
            </View>
          )}
        </Section>

        <View style={styles.bottomPadding} />
      </ScrollView>
    </SafeAreaView>
  );
};

interface QuickActionButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}

const QuickActionButton: React.FC<QuickActionButtonProps> = ({
  icon,
  label,
  onPress,
}) => (
  <TouchableOpacity style={styles.quickAction} onPress={onPress}>
    <View style={styles.quickActionIcon}>
      <Ionicons name={icon} size={24} color={colors.primary} />
    </View>
    <Text style={styles.quickActionLabel}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  userName: {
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
  quickActions: {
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
    backgroundColor: colors.primaryLight + '15',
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
  matchCard: {
    marginBottom: spacing.sm,
  },
  matchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  matchInfo: {
    flex: 1,
  },
  matchCourt: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  matchTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  matchTimeText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  playersNeeded: {
    backgroundColor: colors.warning + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  playersNeededText: {
    ...typography.caption,
    color: '#92400E',
    fontWeight: '500',
  },
  matchPlayers: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  playerAvatars: {
    flexDirection: 'row',
    marginRight: spacing.sm,
  },
  playerAvatar: {
    borderWidth: 2,
    borderColor: colors.card,
    borderRadius: 16,
  },
  playerNames: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    flex: 1,
  },
  courtsScroll: {
    gap: spacing.md,
  },
  courtCard: {
    width: 160,
    padding: spacing.sm,
  },
  courtImage: {
    height: 80,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  courtName: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  courtDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  courtLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flex: 1,
  },
  courtCity: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  courtDistance: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '500',
  },
  emptyState: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  emptyStateText: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  createMatchButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
  },
  createMatchButtonText: {
    ...typography.body,
    color: colors.textInverse,
    fontWeight: '600',
  },
  openMatchCard: {
    marginBottom: spacing.sm,
  },
  openMatchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  openMatchInfo: {
    flex: 1,
  },
  openMatchCourt: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  openMatchTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  openMatchTimeText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  openMatchFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  openMatchSpots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  spotsIndicator: {
    flexDirection: 'row',
    gap: 4,
  },
  spotDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.backgroundTertiary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  spotDotFilled: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  spotsText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  matchTypeTag: {
    backgroundColor: colors.backgroundSecondary,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  matchTypeText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
