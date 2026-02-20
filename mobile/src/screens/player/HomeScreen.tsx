import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Image,
} from 'react-native';

// Padel court images for display
const PADEL_COURT_IMAGES = [
  'https://dynamic-media-cdn.tripadvisor.com/media/photo-o/28/0e/dc/10/padel-courts.jpg?w=900&h=500&s=1',
  'https://cdn.prod.website-files.com/639778ab6f2e51ed2139df9a/67a332d3e877fbf6f80399c1_6602c529afcd4a8bc0f24bd4_club-de-padel-comprar-pistas-mejorset.webp',
  'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQSwB1MedNsh4NjgZ8s13EONynmzShnTw75lQ&s',
];
import { Ionicons } from '@expo/vector-icons';
import { Card, Section, Avatar, SkillBadge, Button } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { discoveryApi } from '../../services/api/discovery';
import { eventsApi } from '../../services/api/events';
import { bookingsApi } from '../../services/api/bookings';
import { Club, GameEvent, Booking } from '../../services/api/types';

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

// Union type for upcoming matches (private bookings or full events)
type UpcomingMatch = {
  type: 'booking';
  data: Booking;
} | {
  type: 'event';
  data: GameEvent;
};

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const { user } = useAuth();
  const [nearbyCourts, setNearbyCourts] = useState<Club[]>([]);
  const [openMatches, setOpenMatches] = useState<GameEvent[]>([]);
  const [upcomingMatches, setUpcomingMatches] = useState<UpcomingMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ref to store AbortController for cleanup
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchData = useCallback(async (signal?: AbortSignal) => {
    try {
      setError(null);
      const [clubs, events, userEvents, userBookings] = await Promise.all([
        discoveryApi.getAllClubs(),
        eventsApi.getOpenEvents({ }, { signal }),
        eventsApi.getMyEvents({ signal }).catch(() => []),
        bookingsApi.getUpcomingBookings({ signal }).catch(() => []),
      ]);

      // Only update state if not aborted
      if (signal?.aborted) return;

      setNearbyCourts(clubs.slice(0, 5));
      setOpenMatches(events.slice(0, 5));

      // Build upcoming matches list:
      // 1. Private bookings (future, confirmed)
      // 2. Events that are FULL (4 players confirmed)
      const now = new Date();
      const upcoming: UpcomingMatch[] = [];

      // Add private/manual bookings (confirmed or pending payment, future only)
      userBookings
        .filter((b: Booking) =>
          (b.type === 'PRIVATE' || b.type === 'MANUAL') &&
          (b.status === 'CONFIRMED' || b.status === 'PENDING_PAYMENT') &&
          new Date(b.start_at) > now
        )
        .forEach((booking: Booking) => {
          upcoming.push({ type: 'booking', data: booking });
        });

      // Add full events (4 players confirmed, future)
      userEvents
        .filter((e: GameEvent) =>
          e.status === 'FULL' &&
          e.slot?.start_at &&
          new Date(e.slot.start_at) > now
        )
        .forEach((event: GameEvent) => {
          upcoming.push({ type: 'event', data: event });
        });

      // Sort by start time
      upcoming.sort((a, b) => {
        const aTime = a.type === 'booking' ? a.data.start_at : a.data.slot?.start_at || '';
        const bTime = b.type === 'booking' ? b.data.start_at : b.data.slot?.start_at || '';
        return new Date(aTime).getTime() - new Date(bTime).getTime();
      });

      setUpcomingMatches(upcoming.slice(0, 5));
    } catch (err: any) {
      // Ignore abort errors (expected when navigating away)
      if (err.name === 'AbortError' || err.name === 'CanceledError') {
        return;
      }
      console.error('Failed to fetch home data:', err);
      setError('Failed to load data. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // Create new AbortController for this effect
    const controller = new AbortController();
    abortControllerRef.current = controller;

    fetchData(controller.signal);

    // Cleanup: abort any in-flight requests when component unmounts
    return () => {
      controller.abort();
    };
  }, [fetchData]);

  const onRefresh = useCallback(() => {
    // Abort any existing request before starting new one
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setRefreshing(true);
    fetchData(controller.signal);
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

  if (error && nearbyCourts.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color={colors.textTertiary} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => { setLoading(true); fetchData(); }}>
            <Ionicons name="refresh" size={18} color={colors.primary} />
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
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
          <QuickActionButton
            icon="trophy"
            label="Ranking"
            onPress={() => navigation.navigate('Leaderboard')}
          />
          <QuickActionButton
            icon="people"
            label="Friends"
            onPress={() => navigation.navigate('Friends')}
          />
        </View>

        {/* My Upcoming Matches */}
        {upcomingMatches.length > 0 && (
          <Section
            title="My Upcoming Matches"
            actionLabel="See all"
            onAction={() => {}}
            style={styles.section}
          >
            {upcomingMatches.map((match) => {
              if (match.type === 'booking') {
                // Private booking
                const booking = match.data;
                return (
                  <Card
                    key={booking.id}
                    style={styles.matchCard}
                    onPress={() => navigation.navigate('MatchDetail', { bookingId: booking.id })}
                  >
                    <View style={styles.matchHeader}>
                      <View style={styles.matchInfo}>
                        <Text style={styles.matchTitle} numberOfLines={1}>{(booking as any).clubs?.name || booking.club?.name || 'Club'}</Text>
                        <Text style={styles.matchSubtitle}>{(booking as any).courts?.name || booking.court?.name || 'Court'}</Text>
                        <View style={styles.matchTime}>
                          <Ionicons
                            name="time-outline"
                            size={14}
                            color={colors.textSecondary}
                          />
                          <Text style={styles.matchTimeText}>
                            {formatEventDate(booking.start_at)} at {formatEventTime(booking.start_at)}
                          </Text>
                        </View>
                      </View>
                      <View style={booking.status === 'PENDING_PAYMENT' ? styles.pendingTag : styles.privateTag}>
                        <Text style={booking.status === 'PENDING_PAYMENT' ? styles.pendingTagText : styles.privateTagText}>
                          {booking.status === 'PENDING_PAYMENT' ? 'Pending Payment' : 'Private'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.matchPlayers}>
                      <View style={styles.playerAvatars}>
                        <View style={styles.playerAvatar}>
                          <Avatar name={user?.first_name || 'You'} size="small" />
                        </View>
                      </View>
                      <Text style={styles.playerNames} numberOfLines={1}>You</Text>
                    </View>
                  </Card>
                );
              } else {
                // Full event (public game with 4 players)
                const event = match.data;
                const startTime = event.slot?.start_at || '';

                // Sort participants to put current user first
                const sortedParticipants = [...(event.participants || [])].sort((a, b) => {
                  if (a.user_id === user?.id) return -1;
                  if (b.user_id === user?.id) return 1;
                  return 0;
                });

                // Build player names with "You" for current user
                const playerNames = sortedParticipants.map(p =>
                  p.user_id === user?.id ? 'You' : (p.user?.first_name || 'Player')
                ).join(', ');

                return (
                  <Card
                    key={event.id}
                    style={styles.matchCard}
                    onPress={() => navigation.navigate('MatchDetail', { matchId: event.id })}
                  >
                    <View style={styles.matchHeader}>
                      <View style={styles.matchInfo}>
                        <Text style={styles.matchTitle} numberOfLines={1}>{event.club?.name || 'Club'}</Text>
                        <Text style={styles.matchSubtitle}>{event.court?.name || 'Court'}</Text>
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
                      <View style={styles.confirmedTag}>
                        <Text style={styles.confirmedTagText}>Confirmed</Text>
                      </View>
                    </View>
                    <View style={styles.matchPlayers}>
                      <View style={styles.playerAvatars}>
                        {sortedParticipants.slice(0, 4).map((participant, index) => (
                          <View
                            key={participant.id}
                            style={[styles.playerAvatar, { marginLeft: index > 0 ? -10 : 0 }]}
                          >
                            <Avatar
                              name={participant.user_id === user?.id ? 'You' : (participant.user?.first_name || 'Player')}
                              size="small"
                            />
                          </View>
                        ))}
                      </View>
                      <Text style={styles.playerNames} numberOfLines={1}>{playerNames || '4 players'}</Text>
                    </View>
                  </Card>
                );
              }
            })}
          </Section>
        )}

        {/* Nearby Courts */}
        <Section
          title="Nearby Courts"
          actionLabel="View all"
          onAction={() => navigation.navigate('Courts')}
          style={styles.courtsSection}
        >
          {nearbyCourts.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.courtsScrollView}
              contentContainerStyle={styles.courtsScroll}
            >
              {nearbyCourts.map((club, index) => (
                <Card
                  key={club.id}
                  style={styles.courtCard}
                  onPress={() => navigation.navigate('CourtDetail', { clubId: club.id })}
                >
                  <Image
                    source={{ uri: PADEL_COURT_IMAGES[index % PADEL_COURT_IMAGES.length] }}
                    style={styles.courtImage}
                    resizeMode="cover"
                  />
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
              const pricePerPlayer = event.slot?.price_total
                ? Math.ceil(event.slot.price_total / 100 / 4)
                : 0;
              // Check both creator_user_id and creator.id (Supabase may replace the field with relation)
              const creatorId = event.creator_user_id || (event.creator as any)?.id;
              // Only mark as creator if both IDs exist and match
              const isCreator = !!(user?.id && creatorId && creatorId === user.id);
              const creatorName = isCreator
                ? 'You'
                : event.creator?.first_name
                  ? `${event.creator.first_name} ${event.creator.last_name?.charAt(0) || ''}.`
                  : 'Player';
              // Backend may return club or clubs depending on endpoint
              const club = event.club || (event as any).clubs;
              const clubName = club?.name || 'Club';

              return (
                <Card
                  key={event.id}
                  style={styles.openMatchCard}
                  onPress={() => navigation.navigate('MatchDetail', { matchId: event.id })}
                >
                  {/* Header: Club name + Skill badge */}
                  <View style={styles.openMatchHeader}>
                    <View style={styles.openMatchInfo}>
                      <Text style={styles.openMatchCourt} numberOfLines={1}>{clubName}</Text>
                      <View style={styles.openMatchMeta}>
                        <Ionicons
                          name="calendar-outline"
                          size={14}
                          color={colors.textSecondary}
                        />
                        <Text style={styles.openMatchMetaText}>
                          {startTime ? `${formatEventDate(startTime)} at ${formatEventTime(startTime)}` : 'Time not set'}
                        </Text>
                      </View>
                    </View>
                    <SkillBadge level={levelToSkillBadge(event.required_level)} />
                  </View>

                  {/* Middle: Spots left + Price */}
                  <View style={styles.openMatchDetails}>
                    <View style={styles.openMatchDetail}>
                      <Ionicons name="people" size={16} color={colors.textSecondary} />
                      <Text style={styles.openMatchDetailText}>
                        {spotsLeft} {spotsLeft === 1 ? 'spot' : 'spots'} left
                      </Text>
                    </View>
                    <View style={styles.openMatchDetail}>
                      <Text style={styles.openMatchPrice}>{pricePerPlayer}€</Text>
                      <Text style={styles.openMatchPriceLabel}>/player</Text>
                    </View>
                  </View>

                  {/* Footer: Organizer + Join/Hosting indicator */}
                  <View style={styles.openMatchFooter}>
                    <View style={styles.openMatchOrganizer}>
                      <Avatar name={creatorName} size="small" />
                      <Text style={styles.openMatchOrganizerText}>
                        {isCreator ? "You're hosting" : `by ${creatorName}`}
                      </Text>
                    </View>
                    {isCreator ? (
                      <View style={styles.hostingBadge}>
                        <Ionicons name="star" size={14} color={colors.warning} />
                        <Text style={styles.hostingBadgeText}>Host</Text>
                      </View>
                    ) : (
                      <Button
                        title="Join"
                        onPress={() => navigation.navigate('MatchDetail', { matchId: event.id })}
                        size="small"
                        variant="primary"
                      />
                    )}
                  </View>
                </Card>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>No open matches nearby</Text>
              <TouchableOpacity
                style={styles.createMatchButton}
                onPress={() => navigation.navigate('Courts')}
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
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  errorText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primaryLight + '20',
    marginTop: spacing.sm,
  },
  retryText: {
    ...typography.body,
    color: colors.primary,
    fontWeight: '600',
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
    marginBottom: spacing.md,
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
  matchTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  matchSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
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
  privateTag: {
    backgroundColor: colors.backgroundSecondary,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  privateTagText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  pendingTag: {
    backgroundColor: colors.warning + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  pendingTagText: {
    ...typography.caption,
    color: colors.warning,
    fontWeight: '500',
  },
  confirmedTag: {
    backgroundColor: colors.secondary + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  confirmedTagText: {
    ...typography.caption,
    color: colors.secondary,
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
  courtsSection: {
    paddingHorizontal: spacing.lg,
  },
  courtsScrollView: {
    marginHorizontal: -spacing.lg,
  },
  courtsScroll: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  courtCard: {
    width: 160,
    padding: spacing.sm,
    shadowOpacity: 0,
    elevation: 0,
  },
  courtImage: {
    height: 80,
    width: '100%',
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.sm,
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
  openMatchMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  openMatchMetaText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  openMatchDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  openMatchDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  openMatchDetailText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  openMatchPrice: {
    ...typography.body,
    fontWeight: '700',
    color: colors.primary,
  },
  openMatchPriceLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  openMatchOrganizer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  openMatchOrganizerText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  hostingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.warning + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  hostingBadgeText: {
    ...typography.caption,
    color: colors.warning,
    fontWeight: '600',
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
