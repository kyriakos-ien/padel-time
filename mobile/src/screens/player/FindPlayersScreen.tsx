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
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Card, Input, Avatar, SkillBadge, Button } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { SkillLevel } from '../../types';
import { eventsApi } from '../../services/api/events';
import { GameEvent } from '../../services/api/types';
import { useAuth } from '../../contexts/AuthContext';

interface FindPlayersScreenProps {
  navigation: any;
}

// Helper functions
const formatMatchDate = (dateString: string): string => {
  const date = new Date(dateString);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (date.toDateString() === today.toDateString()) {
    return 'Today';
  } else if (date.toDateString() === tomorrow.toDateString()) {
    return 'Tomorrow';
  } else {
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }
};

const formatMatchTime = (dateString: string): string => {
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
};

const levelToSkillBadge = (level: number): SkillLevel => {
  if (level <= 3) return 'beginner';
  if (level <= 5) return 'intermediate';
  if (level <= 8) return 'advanced';
  return 'professional';
};

// MVP: Only showing matches tab, players tab hidden
type TabType = 'matches' | 'players';

// Mock data for Players tab (hidden for MVP)
const availablePlayers = [
  {
    id: '1',
    name: 'Elena Rodriguez',
    skillLevel: 'intermediate' as SkillLevel,
    rating: 4.5,
    availability: 'Available today',
    matchesPlayed: 45,
  },
  {
    id: '2',
    name: 'David Garcia',
    skillLevel: 'advanced' as SkillLevel,
    rating: 4.8,
    availability: 'Available weekends',
    matchesPlayed: 120,
  },
];

// Filter Bubble Component
interface FilterBubbleProps {
  label: string;
  isSelected: boolean;
  onPress: () => void;
}

const FilterBubble: React.FC<FilterBubbleProps> = ({ label, isSelected, onPress }) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.95);
  };

  const handlePressOut = () => {
    scale.value = withSpring(1);
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={1}
    >
      <Animated.View
        style={[
          styles.filterBubble,
          isSelected && styles.filterBubbleActive,
          animatedStyle,
        ]}
      >
        <Text
          style={[
            styles.filterBubbleText,
            isSelected && styles.filterBubbleTextActive,
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
};

export const FindPlayersScreen: React.FC<FindPlayersScreenProps> = ({
  navigation,
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('matches');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<SkillLevel | 'all'>('all');

  // Data fetching state
  const [openMatches, setOpenMatches] = useState<GameEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filters: { value: SkillLevel | 'all'; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'beginner', label: 'Beginner' },
    { value: 'intermediate', label: 'Intermediate' },
    { value: 'advanced', label: 'Advanced' },
    { value: 'professional', label: 'Pro' },
  ];

  // Fetch open matches from backend
  const fetchOpenMatches = useCallback(async () => {
    try {
      setError(null);
      const events = await eventsApi.getOpenEvents();
      setOpenMatches(events);
    } catch (err) {
      console.error('Failed to fetch open matches:', err);
      setError('Failed to load matches. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOpenMatches();
  }, [fetchOpenMatches]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchOpenMatches();
  }, [fetchOpenMatches]);

  // Filter matches based on selected skill level and search query
  const filteredMatches = openMatches.filter((event) => {
    const eventSkillLevel = levelToSkillBadge(event.required_level);
    const matchesSkill = selectedFilter === 'all' || eventSkillLevel === selectedFilter;

    // Get club name from event (handle Supabase relation aliasing)
    const club = (event as any)?.clubs || event?.club;
    const clubName = club?.name || '';
    const creator = event?.creator;
    const creatorName = creator ? `${creator.first_name} ${creator.last_name}` : '';

    const matchesSearch = searchQuery === '' ||
      clubName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      creatorName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSkill && matchesSearch;
  });

  // Filter players based on selected skill level and search query (for future use)
  const filteredPlayers = availablePlayers.filter((player) => {
    const matchesSkill = selectedFilter === 'all' || player.skillLevel === selectedFilter;
    const matchesSearch = searchQuery === '' ||
      player.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSkill && matchesSearch;
  });

  const handleJoinMatch = (matchId: string) => {
    // Navigate to match detail screen for team selection and payment
    navigation.navigate('MatchDetail', { matchId });
  };

  const handleInvitePlayer = (playerName: string) => {
    // MVP: Players tab is hidden, but keeping function for future
    console.log('Invite player:', playerName);
  };

  const handleCreateMatch = () => {
    navigation.navigate('Courts');
  };

  // Check if current user is the creator of an event
  const isUserCreator = (event: GameEvent): boolean => {
    if (!user?.id) return false;
    const creatorId = event.creator_user_id || (event.creator as any)?.id;
    return creatorId === user.id;
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Find Players</Text>
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <Input
          placeholder="Search matches..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          leftIcon={
            <Ionicons name="search" size={20} color={colors.textTertiary} />
          }
          containerStyle={styles.searchInput}
        />
      </View>

      {/* MVP: Tabs hidden - only showing Open Matches */}
      {/*
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'matches' && styles.tabActive]}
          onPress={() => setActiveTab('matches')}
        >
          <Ionicons
            name="tennisball-outline"
            size={18}
            color={activeTab === 'matches' ? colors.primary : colors.textSecondary}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === 'matches' && styles.tabTextActive,
            ]}
          >
            Open Matches
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'players' && styles.tabActive]}
          onPress={() => setActiveTab('players')}
        >
          <Ionicons
            name="people-outline"
            size={18}
            color={activeTab === 'players' ? colors.primary : colors.textSecondary}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === 'players' && styles.tabTextActive,
            ]}
          >
            Players
          </Text>
        </TouchableOpacity>
      </View>
      */}

      {/* Filters */}
      <View style={styles.filtersWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersContainer}
        >
          {filters.map((filter) => (
            <FilterBubble
              key={filter.value}
              label={filter.label}
              isSelected={selectedFilter === filter.value}
              onPress={() => setSelectedFilter(filter.value)}
            />
          ))}
        </ScrollView>
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {error && openMatches.length === 0 ? (
          <View style={styles.errorContainer}>
            <Ionicons name="cloud-offline-outline" size={48} color={colors.textTertiary} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={() => { setLoading(true); fetchOpenMatches(); }}>
              <Ionicons name="refresh" size={18} color={colors.primary} />
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : activeTab === 'matches' ? (
          <>
            {filteredMatches.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="tennisball-outline" size={48} color={colors.textTertiary} />
                <Text style={styles.emptyStateTitle}>No matches found</Text>
                <Text style={styles.emptyStateText}>
                  Try adjusting your filters or create a new match
                </Text>
              </View>
            ) : (
              filteredMatches.map((event) => {
                // Extract data from event (handle Supabase relation aliasing)
                const club = (event as any)?.clubs || event?.club;
                const clubName = club?.name || 'Unknown Club';
                const slot = event?.slot;
                const startAt = slot?.start_at || '';
                const bookingData = (event as any)?.bookings;
                const priceTotal = slot?.price_total || bookingData?.price_total || 0;
                const pricePerPlayer = Math.ceil(priceTotal / 100 / 4); // Convert cents to euros, then divide by 4 players
                const spotsLeft = (event.slots_total || 4) - (event.slots_filled || 0);
                const creator = event?.creator;
                const creatorName = creator ? `${creator.first_name} ${creator.last_name}` : 'Unknown';
                const userIsCreator = isUserCreator(event);

                return (
                  <Card
                    key={event.id}
                    style={styles.matchCard}
                    onPress={() => navigation.navigate('MatchDetail', { matchId: event.id })}
                  >
                    <View style={styles.matchHeader}>
                      <View style={styles.matchInfo}>
                        <Text style={styles.matchCourt} numberOfLines={1}>{clubName}</Text>
                        <View style={styles.matchMeta}>
                          <Ionicons
                            name="calendar-outline"
                            size={14}
                            color={colors.textSecondary}
                          />
                          <Text style={styles.matchMetaText}>
                            {startAt ? `${formatMatchDate(startAt)} at ${formatMatchTime(startAt)}` : 'TBD'}
                          </Text>
                        </View>
                      </View>
                      <SkillBadge level={levelToSkillBadge(event.required_level)} />
                    </View>

                    <View style={styles.matchDetails}>
                      <View style={styles.matchDetail}>
                        <Ionicons
                          name="people"
                          size={16}
                          color={colors.textSecondary}
                        />
                        <Text style={styles.matchDetailText}>
                          {spotsLeft} {spotsLeft === 1 ? 'spot' : 'spots'} left
                        </Text>
                      </View>
                      <View style={styles.matchDetail}>
                        <Text style={styles.matchPrice}>{pricePerPlayer}€</Text>
                        <Text style={styles.matchPriceLabel}>/player</Text>
                      </View>
                    </View>

                    <View style={styles.matchFooter}>
                      <View style={styles.organizer}>
                        <Avatar name={userIsCreator ? 'You' : creatorName} size="small" />
                        <Text style={styles.organizerText}>
                          {userIsCreator ? "You're hosting" : `by ${creatorName}`}
                        </Text>
                        {userIsCreator && (
                          <View style={styles.hostBadge}>
                            <Text style={styles.hostBadgeText}>Host</Text>
                          </View>
                        )}
                      </View>
                      {!userIsCreator && (
                        <Button
                          title="Join"
                          onPress={() => handleJoinMatch(event.id)}
                          size="small"
                          variant="primary"
                        />
                      )}
                    </View>
                  </Card>
                );
              })
            )}
          </>
        ) : (
          /* MVP: Players tab hidden but code kept for future */
          <>
            {filteredPlayers.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="people-outline" size={48} color={colors.textTertiary} />
                <Text style={styles.emptyStateTitle}>No players found</Text>
                <Text style={styles.emptyStateText}>
                  Try adjusting your filters
                </Text>
              </View>
            ) : (
              filteredPlayers.map((player) => (
                <Card key={player.id} style={styles.playerCard} onPress={() => {}}>
                  <View style={styles.playerMain}>
                    <Avatar name={player.name} size="large" />
                    <View style={styles.playerInfo}>
                      <Text style={styles.playerName}>{player.name}</Text>
                      <View style={styles.playerStats}>
                        <View style={styles.playerRating}>
                          <Ionicons name="star" size={14} color="#FBBF24" />
                          <Text style={styles.playerRatingText}>{player.rating}</Text>
                        </View>
                        <Text style={styles.playerDivider}>|</Text>
                        <Text style={styles.playerMatches}>
                          {player.matchesPlayed} matches
                        </Text>
                      </View>
                      <SkillBadge level={player.skillLevel} />
                    </View>
                  </View>

                  <View style={styles.playerFooter}>
                    <View style={styles.availability}>
                      <Ionicons
                        name="time-outline"
                        size={14}
                        color={colors.secondary}
                      />
                      <Text style={styles.availabilityText}>{player.availability}</Text>
                    </View>
                    <Button
                      title="Invite"
                      onPress={() => handleInvitePlayer(player.name)}
                      size="small"
                      variant="outline"
                    />
                  </View>
                </Card>
              ))
            )}
          </>
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>
      )}

      {/* FAB */}
      <TouchableOpacity style={styles.fab} onPress={handleCreateMatch}>
        <Ionicons name="add" size={28} color={colors.textInverse} />
      </TouchableOpacity>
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
  searchContainer: {
    paddingHorizontal: spacing.lg,
  },
  searchInput: {
    marginBottom: spacing.sm,
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.xs,
    borderRadius: borderRadius.md,
    backgroundColor: colors.backgroundSecondary,
  },
  tabActive: {
    backgroundColor: colors.primaryLight + '15',
  },
  tabText: {
    ...typography.bodySmall,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.primary,
  },
  filtersWrapper: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  filtersContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  filterBubble: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundSecondary,
    borderWidth: 2,
    borderColor: colors.border,
  },
  filterBubbleActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterBubbleText: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterBubbleTextActive: {
    color: colors.textInverse,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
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
  loadingText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyStateTitle: {
    ...typography.h3,
    color: colors.text,
    marginTop: spacing.md,
  },
  emptyStateText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: 'center',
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
    marginRight: spacing.sm,
  },
  matchCourt: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  matchMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  matchMetaText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  matchDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  matchDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  matchDetailText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  matchPrice: {
    ...typography.body,
    fontWeight: '700',
    color: colors.primary,
  },
  matchPriceLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  matchFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  organizer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  organizerText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  hostBadge: {
    backgroundColor: colors.primary + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  hostBadgeText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.primary,
  },
  playerCard: {
    marginBottom: spacing.md,
  },
  playerMain: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  playerInfo: {
    flex: 1,
    marginLeft: spacing.md,
    justifyContent: 'center',
  },
  playerName: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  playerStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  playerRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  playerRatingText: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: '500',
  },
  playerDivider: {
    ...typography.bodySmall,
    color: colors.textTertiary,
    marginHorizontal: spacing.sm,
  },
  playerMatches: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  playerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  availability: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  availabilityText: {
    ...typography.bodySmall,
    color: colors.secondary,
    fontWeight: '500',
  },
  bottomPadding: {
    height: spacing.xxl + spacing.lg,
  },
  fab: {
    position: 'absolute',
    bottom: spacing.xl,
    right: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
});
