import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Alert,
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

interface FindPlayersScreenProps {
  navigation: any;
}

// Mock data
const openMatches = [
  {
    id: '1',
    courtName: 'Padel Club Barcelona',
    date: 'Today',
    time: '18:00',
    playersNeeded: 2,
    skillLevel: 'intermediate' as SkillLevel,
    organizer: { name: 'Carlos M.' },
    price: 12,
  },
  {
    id: '2',
    courtName: 'Central Padel',
    date: 'Tomorrow',
    time: '10:00',
    playersNeeded: 1,
    skillLevel: 'advanced' as SkillLevel,
    organizer: { name: 'Maria L.' },
    price: 10,
  },
  {
    id: '3',
    courtName: 'Sport Center Elite',
    date: 'Sat, Jan 11',
    time: '16:00',
    playersNeeded: 3,
    skillLevel: 'beginner' as SkillLevel,
    organizer: { name: 'David G.' },
    price: 8,
  },
  {
    id: '4',
    courtName: 'Beach Padel Club',
    date: 'Sun, Jan 12',
    time: '11:00',
    playersNeeded: 1,
    skillLevel: 'professional' as SkillLevel,
    organizer: { name: 'Ana R.' },
    price: 15,
  },
];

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
  {
    id: '3',
    name: 'Sofia Martinez',
    skillLevel: 'beginner' as SkillLevel,
    rating: 4.2,
    availability: 'Available evenings',
    matchesPlayed: 15,
  },
  {
    id: '4',
    name: 'Pablo Fernandez',
    skillLevel: 'professional' as SkillLevel,
    rating: 4.9,
    availability: 'Available mornings',
    matchesPlayed: 250,
  },
];

type TabType = 'matches' | 'players';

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
  const [activeTab, setActiveTab] = useState<TabType>('matches');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<SkillLevel | 'all'>('all');

  const filters: { value: SkillLevel | 'all'; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'beginner', label: 'Beginner' },
    { value: 'intermediate', label: 'Intermediate' },
    { value: 'advanced', label: 'Advanced' },
    { value: 'professional', label: 'Pro' },
  ];

  // Filter matches based on selected skill level and search query
  const filteredMatches = useMemo(() => {
    return openMatches.filter((match) => {
      const matchesSkill = selectedFilter === 'all' || match.skillLevel === selectedFilter;
      const matchesSearch = searchQuery === '' ||
        match.courtName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        match.organizer.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesSkill && matchesSearch;
    });
  }, [selectedFilter, searchQuery]);

  // Filter players based on selected skill level and search query
  const filteredPlayers = useMemo(() => {
    return availablePlayers.filter((player) => {
      const matchesSkill = selectedFilter === 'all' || player.skillLevel === selectedFilter;
      const matchesSearch = searchQuery === '' ||
        player.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesSkill && matchesSearch;
    });
  }, [selectedFilter, searchQuery]);

  const handleJoinMatch = (matchId: string) => {
    Alert.alert(
      'Join Match',
      'Are you sure you want to join this match?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Join',
          onPress: () => {
            // TODO: Implement join match logic
            Alert.alert('Success', 'You have joined the match!');
          }
        },
      ]
    );
  };

  const handleInvitePlayer = (playerName: string) => {
    Alert.alert(
      'Invite Player',
      `Send an invite to ${playerName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send Invite',
          onPress: () => {
            // TODO: Implement invite logic
            Alert.alert('Invite Sent', `Invitation sent to ${playerName}!`);
          }
        },
      ]
    );
  };

  const handleCreateMatch = () => {
    navigation.navigate('Courts');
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
          placeholder="Search matches or players..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          leftIcon={
            <Ionicons name="search" size={20} color={colors.textTertiary} />
          }
          containerStyle={styles.searchInput}
        />
      </View>

      {/* Tabs */}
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
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {activeTab === 'matches' ? (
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
              filteredMatches.map((match) => (
                <Card
                  key={match.id}
                  style={styles.matchCard}
                  onPress={() => navigation.navigate('MatchDetail', { matchId: match.id })}
                >
                  <View style={styles.matchHeader}>
                    <View style={styles.matchInfo}>
                      <Text style={styles.matchCourt}>{match.courtName}</Text>
                      <View style={styles.matchMeta}>
                        <Ionicons
                          name="calendar-outline"
                          size={14}
                          color={colors.textSecondary}
                        />
                        <Text style={styles.matchMetaText}>
                          {match.date} at {match.time}
                        </Text>
                      </View>
                    </View>
                    <SkillBadge level={match.skillLevel} />
                  </View>

                  <View style={styles.matchDetails}>
                    <View style={styles.matchDetail}>
                      <Ionicons
                        name="people"
                        size={16}
                        color={colors.textSecondary}
                      />
                      <Text style={styles.matchDetailText}>
                        {match.playersNeeded} {match.playersNeeded === 1 ? 'spot' : 'spots'} left
                      </Text>
                    </View>
                    <View style={styles.matchDetail}>
                      <Text style={styles.matchPrice}>{match.price}€</Text>
                      <Text style={styles.matchPriceLabel}>/player</Text>
                    </View>
                  </View>

                  <View style={styles.matchFooter}>
                    <View style={styles.organizer}>
                      <Avatar name={match.organizer.name} size="small" />
                      <Text style={styles.organizerText}>
                        by {match.organizer.name}
                      </Text>
                    </View>
                    <Button
                      title="Join"
                      onPress={() => handleJoinMatch(match.id)}
                      size="small"
                      variant="primary"
                    />
                  </View>
                </Card>
              ))
            )}
          </>
        ) : (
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
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyStateTitle: {
    ...typography.body,
    fontWeight: '600',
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
