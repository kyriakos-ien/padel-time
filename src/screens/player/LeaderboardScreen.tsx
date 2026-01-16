import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface LeaderboardScreenProps {
  navigation: any;
}

// =============================================================================
// COMING SOON PLACEHOLDER - Leaderboard feature hidden for MVP
// The full implementation is commented out below and will be enabled in a future update
// =============================================================================

export const LeaderboardScreen: React.FC<LeaderboardScreenProps> = ({
  navigation,
}) => {
  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Leaderboard</Text>
      </View>

      {/* Coming Soon Content */}
      <View style={styles.comingSoonContainer}>
        <View style={styles.iconContainer}>
          <Ionicons name="trophy-outline" size={80} color={colors.primary} />
        </View>
        <Text style={styles.comingSoonTitle}>Coming Soon</Text>
        <Text style={styles.comingSoonDescription}>
          We're working on an exciting ranking system where you can compete with other players and climb the leaderboard.
        </Text>
        <View style={styles.featureList}>
          <View style={styles.featureItem}>
            <Ionicons name="checkmark-circle" size={20} color={colors.secondary} />
            <Text style={styles.featureText}>Global & local rankings</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="checkmark-circle" size={20} color={colors.secondary} />
            <Text style={styles.featureText}>Points for every match</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="checkmark-circle" size={20} color={colors.secondary} />
            <Text style={styles.featureText}>Weekly & monthly challenges</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="checkmark-circle" size={20} color={colors.secondary} />
            <Text style={styles.featureText}>Achievements & badges</Text>
          </View>
        </View>
        <Text style={styles.stayTuned}>Stay tuned for updates!</Text>
      </View>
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
  comingSoonContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  iconContainer: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: colors.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  comingSoonTitle: {
    ...typography.h1,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  comingSoonDescription: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
    lineHeight: 24,
  },
  featureList: {
    alignSelf: 'stretch',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  featureText: {
    ...typography.body,
    color: colors.text,
  },
  stayTuned: {
    ...typography.bodySmall,
    color: colors.textTertiary,
    fontStyle: 'italic',
  },
});

// =============================================================================
// ORIGINAL LEADERBOARD IMPLEMENTATION - Commented out for MVP
// Uncomment and restore when ready to enable ranking/points system
// =============================================================================

/*
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Avatar, SkillBadge } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { SkillLevel } from '../../types';

interface LeaderboardScreenProps {
  navigation: any;
}

// Mock data
const leaderboardData = [
  {
    rank: 1,
    name: 'Carlos Rodriguez',
    points: 2850,
    matchesWon: 89,
    matchesPlayed: 102,
    skillLevel: 'professional' as SkillLevel,
    trend: 'up' as const,
  },
  {
    rank: 2,
    name: 'Maria Santos',
    points: 2720,
    matchesWon: 76,
    matchesPlayed: 92,
    skillLevel: 'professional' as SkillLevel,
    trend: 'up' as const,
  },
  {
    rank: 3,
    name: 'David Martinez',
    points: 2680,
    matchesWon: 82,
    matchesPlayed: 98,
    skillLevel: 'advanced' as SkillLevel,
    trend: 'down' as const,
  },
  {
    rank: 4,
    name: 'Elena Garcia',
    points: 2540,
    matchesWon: 71,
    matchesPlayed: 88,
    skillLevel: 'advanced' as SkillLevel,
    trend: 'same' as const,
  },
  {
    rank: 5,
    name: 'Miguel Lopez',
    points: 2490,
    matchesWon: 68,
    matchesPlayed: 85,
    skillLevel: 'advanced' as SkillLevel,
    trend: 'up' as const,
  },
  {
    rank: 6,
    name: 'Sofia Fernandez',
    points: 2410,
    matchesWon: 64,
    matchesPlayed: 82,
    skillLevel: 'intermediate' as SkillLevel,
    trend: 'up' as const,
  },
  {
    rank: 7,
    name: 'Pablo Ruiz',
    points: 2380,
    matchesWon: 62,
    matchesPlayed: 80,
    skillLevel: 'intermediate' as SkillLevel,
    trend: 'down' as const,
  },
  {
    rank: 8,
    name: 'Ana Torres',
    points: 2320,
    matchesWon: 59,
    matchesPlayed: 78,
    skillLevel: 'intermediate' as SkillLevel,
    trend: 'same' as const,
  },
];

const currentUser = {
  rank: 42,
  name: 'John Doe',
  points: 1580,
  matchesWon: 28,
  matchesPlayed: 45,
  skillLevel: 'intermediate' as SkillLevel,
  trend: 'up' as const,
};

type RegionFilter = 'local' | 'national' | 'global';

export const LeaderboardScreen: React.FC<LeaderboardScreenProps> = ({
  navigation,
}) => {
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('local');

  const showRankingInfo = () => {
    Alert.alert(
      'How Ranking Works',
      'Your ranking is determined by the points you earn from playing matches.\n\n' +
      '• Win a match: +25 points\n' +
      '• Lose a match: -10 points\n' +
      '• Play against higher-ranked players: Bonus points\n' +
      '• Consecutive wins: Streak bonus\n\n' +
      'Rankings are updated after each match. Play more to climb the leaderboard!',
      [{ text: 'Got it', style: 'default' }]
    );
  };

  const getTrendIcon = (trend: 'up' | 'down' | 'same') => {
    switch (trend) {
      case 'up':
        return { name: 'arrow-up', color: colors.success };
      case 'down':
        return { name: 'arrow-down', color: colors.error };
      default:
        return { name: 'remove', color: colors.textTertiary };
    }
  };

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1:
        return { bg: '#FEF3C7', text: '#B45309', icon: 'trophy' };
      case 2:
        return { bg: '#F3F4F6', text: '#4B5563', icon: 'medal' };
      case 3:
        return { bg: '#FED7AA', text: '#C2410C', icon: 'medal' };
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Leaderboard</Text>
        <TouchableOpacity style={styles.infoButton} onPress={showRankingInfo}>
          <Ionicons name="information-circle-outline" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.filtersContainer}>
        <View style={styles.regionSelector}>
          <Ionicons name="location-outline" size={18} color={colors.textSecondary} />
          <Text style={styles.regionText}>
            {regionFilter.charAt(0).toUpperCase() + regionFilter.slice(1)}
          </Text>
          <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.podium}>
          <View style={styles.podiumItem}>
            <View style={styles.podiumAvatarContainer}>
              <Avatar name={leaderboardData[1].name} size="large" />
              <View style={[styles.podiumBadge, { backgroundColor: '#9CA3AF' }]}>
                <Text style={styles.podiumBadgeText}>2</Text>
              </View>
            </View>
            <Text style={styles.podiumName} numberOfLines={1}>
              {leaderboardData[1].name.split(' ')[0]}
            </Text>
            <Text style={styles.podiumPoints}>{leaderboardData[1].points} pts</Text>
            <View style={[styles.podiumBar, styles.podiumBar2]} />
          </View>

          <View style={styles.podiumItem}>
            <View style={styles.crownContainer}>
              <Ionicons name="trophy" size={24} color="#F59E0B" />
            </View>
            <View style={styles.podiumAvatarContainer}>
              <Avatar name={leaderboardData[0].name} size="xlarge" />
              <View style={[styles.podiumBadge, { backgroundColor: '#F59E0B' }]}>
                <Text style={styles.podiumBadgeText}>1</Text>
              </View>
            </View>
            <Text style={styles.podiumName} numberOfLines={1}>
              {leaderboardData[0].name.split(' ')[0]}
            </Text>
            <Text style={styles.podiumPoints}>{leaderboardData[0].points} pts</Text>
            <View style={[styles.podiumBar, styles.podiumBar1]} />
          </View>

          <View style={styles.podiumItem}>
            <View style={styles.podiumAvatarContainer}>
              <Avatar name={leaderboardData[2].name} size="large" />
              <View style={[styles.podiumBadge, { backgroundColor: '#D97706' }]}>
                <Text style={styles.podiumBadgeText}>3</Text>
              </View>
            </View>
            <Text style={styles.podiumName} numberOfLines={1}>
              {leaderboardData[2].name.split(' ')[0]}
            </Text>
            <Text style={styles.podiumPoints}>{leaderboardData[2].points} pts</Text>
            <View style={[styles.podiumBar, styles.podiumBar3]} />
          </View>
        </View>

        <View style={styles.listContainer}>
          {leaderboardData.slice(3).map((player) => (
            <Card key={player.rank} style={styles.playerCard} onPress={() => {}}>
              <Text style={styles.playerRank}>{player.rank}</Text>
              <Avatar name={player.name} size="medium" />
              <View style={styles.playerInfo}>
                <Text style={styles.playerName}>{player.name}</Text>
                <View style={styles.playerStats}>
                  <Text style={styles.playerMatches}>
                    {player.matchesWon}/{player.matchesPlayed} won
                  </Text>
                </View>
              </View>
              <View style={styles.playerPoints}>
                <Text style={styles.pointsValue}>{player.points}</Text>
                <Text style={styles.pointsLabel}>pts</Text>
              </View>
              <View style={styles.trendIndicator}>
                <Ionicons
                  name={getTrendIcon(player.trend).name as any}
                  size={16}
                  color={getTrendIcon(player.trend).color}
                />
              </View>
            </Card>
          ))}
        </View>

        <View style={styles.yourPosition}>
          <Text style={styles.yourPositionLabel}>Your Position</Text>
          <Card style={styles.yourPositionCard}>
            <Text style={styles.playerRank}>{currentUser.rank}</Text>
            <Avatar name={currentUser.name} size="medium" />
            <View style={styles.playerInfo}>
              <Text style={styles.playerName}>{currentUser.name} (You)</Text>
              <View style={styles.playerStats}>
                <Text style={styles.playerMatches}>
                  {currentUser.matchesWon}/{currentUser.matchesPlayed} won
                </Text>
              </View>
            </View>
            <View style={styles.playerPoints}>
              <Text style={styles.pointsValue}>{currentUser.points}</Text>
              <Text style={styles.pointsLabel}>pts</Text>
            </View>
            <View style={styles.trendIndicator}>
              <Ionicons
                name={getTrendIcon(currentUser.trend).name as any}
                size={16}
                color={getTrendIcon(currentUser.trend).color}
              />
            </View>
          </Card>
        </View>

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
  infoButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filtersContainer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  regionSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  regionText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  podium: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  podiumItem: {
    alignItems: 'center',
    flex: 1,
  },
  crownContainer: {
    marginBottom: spacing.xs,
  },
  podiumAvatarContainer: {
    position: 'relative',
    marginBottom: spacing.sm,
  },
  podiumBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
  podiumBadgeText: {
    ...typography.caption,
    color: colors.textInverse,
    fontWeight: '700',
  },
  podiumName: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  podiumPoints: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  podiumBar: {
    width: '80%',
    borderRadius: borderRadius.sm,
  },
  podiumBar1: {
    height: 80,
    backgroundColor: '#FEF3C7',
  },
  podiumBar2: {
    height: 60,
    backgroundColor: '#F3F4F6',
  },
  podiumBar3: {
    height: 40,
    backgroundColor: '#FED7AA',
  },
  listContainer: {
    paddingHorizontal: spacing.lg,
  },
  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  playerRank: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textSecondary,
    width: 28,
    textAlign: 'center',
  },
  playerInfo: {
    flex: 1,
    marginLeft: spacing.sm,
  },
  playerName: {
    ...typography.body,
    fontWeight: '500',
    color: colors.text,
  },
  playerStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  playerMatches: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  playerPoints: {
    alignItems: 'flex-end',
    marginRight: spacing.sm,
  },
  pointsValue: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  pointsLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  trendIndicator: {
    width: 24,
    alignItems: 'center',
  },
  yourPosition: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  yourPositionLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  yourPositionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight + '10',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
*/
