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
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Card, Avatar, SkillBadge, Section } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface ProfileScreenProps {
  navigation: any;
}

type SidePreference = 'left' | 'right' | 'both';
type TimePreference = 'morning' | 'afternoon' | 'evening';
type HandPreference = 'left' | 'right';

// Mock user data
const userData = {
  name: 'John Doe',
  email: 'john.doe@email.com',
  location: 'Barcelona, Spain',
  memberSince: 'January 2024',
  skillLevel: 'intermediate' as const,
  stats: {
    matchesPlayed: 45,
    matchesWon: 28,
    winRate: 62,
    ranking: 42,
    points: 1580,
  },
};

const achievements = [
  {
    id: '1',
    icon: 'trophy',
    title: 'First Victory',
    description: 'Win your first match',
    unlocked: true,
    unlockedDate: 'Jan 15, 2024',
    color: '#FBBF24',
  },
  {
    id: '2',
    icon: 'flame',
    title: 'On Fire',
    description: 'Win 5 matches in a row',
    unlocked: true,
    unlockedDate: 'Feb 20, 2024',
    color: '#EF4444',
  },
  {
    id: '3',
    icon: 'people',
    title: 'Team Player',
    description: 'Play with 10 different partners',
    unlocked: true,
    unlockedDate: 'Mar 5, 2024',
    color: '#3B82F6',
  },
  {
    id: '4',
    icon: 'star',
    title: 'Rising Star',
    description: 'Reach top 50 ranking',
    unlocked: true,
    unlockedDate: 'Apr 10, 2024',
    color: '#8B5CF6',
  },
  {
    id: '5',
    icon: 'medal',
    title: 'Century',
    description: 'Play 100 matches',
    unlocked: false,
    progress: 45,
    total: 100,
    color: '#10B981',
  },
  {
    id: '6',
    icon: 'ribbon',
    title: 'Champion',
    description: 'Win a tournament',
    unlocked: false,
    color: '#F59E0B',
  },
];

const friends = [
  { id: '1', name: 'Carlos M.', skillLevel: 'intermediate' as const, online: true },
  { id: '2', name: 'Maria L.', skillLevel: 'advanced' as const, online: true },
  { id: '3', name: 'David G.', skillLevel: 'beginner' as const, online: false },
  { id: '4', name: 'Elena R.', skillLevel: 'intermediate' as const, online: false },
  { id: '5', name: 'Miguel S.', skillLevel: 'professional' as const, online: true },
];

const recentMatches = [
  {
    id: '1',
    date: 'Today',
    time: '18:00',
    venue: 'Padel Club Barcelona',
    result: 'won' as const,
    score: '6-4, 6-3',
    partner: 'Carlos M.',
    opponents: ['Maria L.', 'David G.'],
  },
  {
    id: '2',
    date: 'Yesterday',
    time: '10:00',
    venue: 'Sport Center Madrid',
    result: 'lost' as const,
    score: '4-6, 3-6',
    partner: 'Elena R.',
    opponents: ['Miguel S.', 'Ana P.'],
  },
  {
    id: '3',
    date: 'Dec 28',
    time: '19:30',
    venue: 'Padel Club Barcelona',
    result: 'won' as const,
    score: '6-2, 7-5',
    partner: 'Maria L.',
    opponents: ['Carlos M.', 'David G.'],
  },
];

// Preference Button Component
interface PreferenceButtonProps {
  label: string;
  icon?: string;
  isSelected: boolean;
  onPress: () => void;
  color?: string;
}

const PreferenceButton: React.FC<PreferenceButtonProps> = ({
  label,
  icon,
  isSelected,
  onPress,
  color,
}) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    scale.value = withSequence(
      withTiming(0.9, { duration: 100 }),
      withSpring(1)
    );
    onPress();
  };

  return (
    <TouchableOpacity onPress={handlePress} activeOpacity={1}>
      <Animated.View
        style={[
          styles.preferenceButton,
          isSelected && [styles.preferenceButtonActive, color ? { borderColor: color, backgroundColor: color + '15' } : {}],
          animatedStyle,
        ]}
      >
        {icon && (
          <Ionicons
            name={icon as any}
            size={20}
            color={isSelected ? (color || colors.primary) : colors.textSecondary}
          />
        )}
        <Text
          style={[
            styles.preferenceButtonText,
            isSelected && [styles.preferenceButtonTextActive, color ? { color } : {}],
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
};

// Achievement Card Component
interface AchievementCardProps {
  achievement: typeof achievements[0];
}

const AchievementCard: React.FC<AchievementCardProps> = ({ achievement }) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    if (achievement.unlocked) {
      scale.value = withSequence(
        withSpring(1.05),
        withSpring(1)
      );
      Alert.alert(
        achievement.title,
        `${achievement.description}\n\nUnlocked: ${achievement.unlockedDate}`
      );
    } else if (achievement.progress) {
      Alert.alert(
        achievement.title,
        `${achievement.description}\n\nProgress: ${achievement.progress}/${achievement.total}`
      );
    }
  };

  return (
    <TouchableOpacity onPress={handlePress} activeOpacity={0.8}>
      <Animated.View
        style={[
          styles.achievementCard,
          !achievement.unlocked && styles.achievementLocked,
          animatedStyle,
        ]}
      >
        <View
          style={[
            styles.achievementIcon,
            { backgroundColor: achievement.unlocked ? achievement.color + '20' : colors.backgroundTertiary },
          ]}
        >
          <Ionicons
            name={achievement.icon as any}
            size={24}
            color={achievement.unlocked ? achievement.color : colors.textTertiary}
          />
        </View>
        <Text
          style={[
            styles.achievementTitle,
            !achievement.unlocked && styles.achievementTitleLocked,
          ]}
          numberOfLines={1}
        >
          {achievement.title}
        </Text>
        {achievement.unlocked ? (
          <Ionicons name="checkmark-circle" size={16} color={colors.secondary} />
        ) : achievement.progress ? (
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${(achievement.progress / achievement.total!) * 100}%` },
                ]}
              />
            </View>
            <Text style={styles.progressText}>
              {achievement.progress}/{achievement.total}
            </Text>
          </View>
        ) : (
          <Ionicons name="lock-closed" size={14} color={colors.textTertiary} />
        )}
      </Animated.View>
    </TouchableOpacity>
  );
};

// Friend Card Component
interface FriendCardProps {
  friend: typeof friends[0];
}

const FriendCard: React.FC<FriendCardProps> = ({ friend }) => {
  return (
    <View style={styles.friendCard}>
      <View style={styles.friendAvatarContainer}>
        <Avatar name={friend.name} size="medium" />
        {friend.online && <View style={styles.onlineIndicator} />}
      </View>
      <View style={styles.friendInfo}>
        <Text style={styles.friendName}>{friend.name}</Text>
        <SkillBadge level={friend.skillLevel} />
      </View>
    </View>
  );
};

// Match Card Component
interface MatchCardProps {
  match: typeof recentMatches[0];
  onPress?: () => void;
}

const MatchCard: React.FC<MatchCardProps> = ({ match, onPress }) => {
  const isWin = match.result === 'won';

  return (
    <TouchableOpacity style={styles.matchCard} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.matchHeader}>
        <View style={styles.matchDateContainer}>
          <Text style={styles.matchDate}>{match.date}</Text>
          <Text style={styles.matchTime}>{match.time}</Text>
        </View>
        <View style={[styles.matchResultBadge, isWin ? styles.matchWon : styles.matchLost]}>
          <Text style={[styles.matchResultText, isWin ? styles.matchWonText : styles.matchLostText]}>
            {isWin ? 'Won' : 'Lost'}
          </Text>
        </View>
      </View>
      <View style={styles.matchScore}>
        <Text style={styles.matchScoreText}>{match.score}</Text>
      </View>
      <View style={styles.matchDetails}>
        <View style={styles.matchTeam}>
          <Ionicons name="people" size={14} color={colors.textSecondary} />
          <Text style={styles.matchTeamText}>with {match.partner}</Text>
        </View>
        <View style={styles.matchVenue}>
          <Ionicons name="location" size={14} color={colors.textSecondary} />
          <Text style={styles.matchVenueText} numberOfLines={1}>{match.venue}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ navigation }) => {
  const [handPreference, setHandPreference] = useState<HandPreference>('right');
  const [sidePreference, setSidePreference] = useState<SidePreference>('right');
  const [timePreferences, setTimePreferences] = useState<TimePreference[]>(['afternoon', 'evening']);

  const toggleTimePreference = (time: TimePreference) => {
    setTimePreferences((prev) => {
      if (prev.includes(time)) {
        if (prev.length === 1) return prev; // Keep at least one selected
        return prev.filter((t) => t !== time);
      }
      return [...prev, time];
    });
  };

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log Out', style: 'destructive', onPress: () => navigation.navigate('Welcome') },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Profile</Text>
          <TouchableOpacity style={styles.settingsButton} onPress={() => navigation.navigate('Settings')}>
            <Ionicons name="settings-outline" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Profile Card */}
        <View style={styles.profileSection}>
          <TouchableOpacity style={styles.avatarContainer}>
            <Avatar name={userData.name} size="xlarge" />
            <View style={styles.editAvatarBadge}>
              <Ionicons name="camera" size={14} color={colors.textInverse} />
            </View>
          </TouchableOpacity>
          <Text style={styles.userName}>{userData.name}</Text>
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={16} color={colors.textSecondary} />
            <Text style={styles.location}>{userData.location}</Text>
          </View>
          <View style={styles.skillBadgeContainer}>
          <SkillBadge level={userData.skillLevel} />
        </View>
        </View>

        {/* Stats */}
        <Card style={styles.statsCard}>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{userData.stats.matchesPlayed}</Text>
              <Text style={styles.statLabel}>Matches</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{userData.stats.winRate}%</Text>
              <Text style={styles.statLabel}>Win Rate</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{userData.stats.points}</Text>
              <Text style={styles.statLabel}>Points</Text>
            </View>
          </View>
        </Card>

        {/* Recent Matches */}
        <Section
          title="Recent Matches"
          actionLabel="View All"
          onAction={() => {}}
          style={styles.section}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.matchesScroll}
          >
            {recentMatches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                onPress={() => navigation.navigate('MatchDetail', { matchId: match.id })}
              />
            ))}
          </ScrollView>
        </Section>

        {/* Player Preferences */}
        <Section title="Player Preferences" style={styles.section}>

          {/* Best Hand Preference */}
          <View style={styles.preferenceGroup}>
            <View style={styles.preferenceHeader}>
              <Ionicons name="hand-left" size={20} color={colors.primary} />
              <Text style={styles.preferenceTitle}>Best Hand</Text>
            </View>
            <Text style={styles.preferenceDescription}>
              Which is your dominant hand?
            </Text>
            <View style={styles.preferenceOptions}>
              <PreferenceButton
                label="Left"
                icon="hand-left"
                isSelected={handPreference === 'left'}
                onPress={() => setHandPreference('left')}
              />
              <PreferenceButton
                label="Right"
                icon="hand-right"
                isSelected={handPreference === 'right'}
                onPress={() => setHandPreference('right')}
              />
            </View>
          </View>

          {/* Side Preference */}
          <View style={styles.preferenceGroup}>
            <View style={styles.preferenceHeader}>
              <Ionicons name="swap-horizontal" size={20} color={colors.primary} />
              <Text style={styles.preferenceTitle}>Court Side</Text>
            </View>
            <Text style={styles.preferenceDescription}>
              Which side of the court do you prefer?
            </Text>
            <View style={styles.preferenceOptions}>
              <PreferenceButton
                label="Left"
                icon="arrow-back"
                isSelected={sidePreference === 'left'}
                onPress={() => setSidePreference('left')}
              />
              <PreferenceButton
                label="Right"
                icon="arrow-forward"
                isSelected={sidePreference === 'right'}
                onPress={() => setSidePreference('right')}
              />
              <PreferenceButton
                label="Both"
                icon="sync"
                isSelected={sidePreference === 'both'}
                onPress={() => setSidePreference('both')}
              />
            </View>
          </View>

          {/* Time Preference */}
          <View style={styles.preferenceGroup}>
            <View style={styles.preferenceHeader}>
              <Ionicons name="time" size={20} color={colors.primary} />
              <Text style={styles.preferenceTitle}>Preferred Time</Text>
            </View>
            <Text style={styles.preferenceDescription}>
              When do you usually play? (Select all that apply)
            </Text>
            <View style={styles.preferenceOptions}>
              <PreferenceButton
                label="Morning"
                icon="sunny"
                isSelected={timePreferences.includes('morning')}
                onPress={() => toggleTimePreference('morning')}
                color="#F59E0B"
              />
              <PreferenceButton
                label="Afternoon"
                icon="partly-sunny"
                isSelected={timePreferences.includes('afternoon')}
                onPress={() => toggleTimePreference('afternoon')}
                color="#3B82F6"
              />
              <PreferenceButton
                label="Evening"
                icon="moon"
                isSelected={timePreferences.includes('evening')}
                onPress={() => toggleTimePreference('evening')}
                color="#8B5CF6"
              />
            </View>
          </View>
        </Section>

        {/* Achievements */}
        <Section
          title="Achievements"
          actionLabel={`${achievements.filter(a => a.unlocked).length}/${achievements.length}`}
          onAction={() => navigation.navigate('Achievements')}
          style={styles.section}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.achievementsScroll}
          >
            {achievements.map((achievement) => (
              <AchievementCard key={achievement.id} achievement={achievement} />
            ))}
          </ScrollView>
        </Section>

        {/* Friends */}
        <Section
          title="Friends"
          actionLabel={`${friends.length} friends`}
          onAction={() => {}}
          style={styles.section}
        >
          <Card style={styles.friendsCard}>
            {friends.slice(0, 4).map((friend, index) => (
              <View key={friend.id}>
                <FriendCard friend={friend} />
                {index < Math.min(friends.length, 4) - 1 && <View style={styles.friendDivider} />}
              </View>
            ))}
            <TouchableOpacity
              style={styles.viewAllFriends}
              onPress={() => navigation.navigate('Friends')}
            >
              <Text style={styles.viewAllFriendsText}>
                View all {friends.length} friends
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.primary} />
            </TouchableOpacity>
          </Card>
        </Section>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickAction} onPress={() => {}}>
            <Ionicons name="card-outline" size={22} color={colors.textSecondary} />
            <Text style={styles.quickActionText}>Payment</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickAction} onPress={() => {}}>
            <Ionicons name="notifications-outline" size={22} color={colors.textSecondary} />
            <Text style={styles.quickActionText}>Notifications</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickAction} onPress={() => {}}>
            <Ionicons name="help-circle-outline" size={22} color={colors.textSecondary} />
            <Text style={styles.quickActionText}>Help</Text>
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={22} color={colors.error} />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

        <Text style={styles.memberSince}>
          Member since {userData.memberSince}
        </Text>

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
  settingsButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileSection: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  avatarContainer: {
    position: 'relative',
  },
  editAvatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
  userName: {
    ...typography.h2,
    color: colors.text,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  location: {
    ...typography.body,
    color: colors.textSecondary,
  },
  skillBadgeContainer: {
    marginTop: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsCard: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    ...typography.h3,
    color: colors.text,
    marginBottom: 2,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: colors.borderLight,
  },
  section: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  preferenceGroup: {
    marginBottom: spacing.lg,
  },
  preferenceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  preferenceTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  preferenceDescription: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  preferenceOptions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  preferenceButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.backgroundSecondary,
  },
  preferenceButtonActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight + '15',
  },
  preferenceButtonText: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  preferenceButtonTextActive: {
    color: colors.primary,
  },
  achievementsScroll: {
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
  matchesScroll: {
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
  matchCard: {
    width: 200,
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
  },
  matchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  matchDateContainer: {},
  matchDate: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.text,
  },
  matchTime: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  matchResultBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  matchWon: {
    backgroundColor: colors.secondary + '20',
  },
  matchLost: {
    backgroundColor: colors.error + '20',
  },
  matchResultText: {
    ...typography.caption,
    fontWeight: '600',
  },
  matchWonText: {
    color: colors.secondary,
  },
  matchLostText: {
    color: colors.error,
  },
  matchScore: {
    marginBottom: spacing.sm,
  },
  matchScoreText: {
    ...typography.h3,
    color: colors.text,
  },
  matchDetails: {
    gap: spacing.xs,
  },
  matchTeam: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  matchTeamText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  matchVenue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  matchVenueText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  achievementCard: {
    width: 100,
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
  },
  achievementLocked: {
    opacity: 0.6,
  },
  achievementIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  achievementTitle: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  achievementTitleLocked: {
    color: colors.textSecondary,
  },
  progressContainer: {
    width: '100%',
    alignItems: 'center',
  },
  progressBar: {
    width: '100%',
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  progressText: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textTertiary,
    marginTop: 2,
  },
  friendsCard: {
    padding: 0,
    overflow: 'hidden',
  },
  friendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  friendAvatarContainer: {
    position: 'relative',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.secondary,
    borderWidth: 2,
    borderColor: colors.card,
  },
  friendInfo: {
    flex: 1,
    marginLeft: spacing.md,
  },
  friendName: {
    ...typography.body,
    fontWeight: '500',
    color: colors.text,
    marginBottom: 4,
  },
  friendDivider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginLeft: spacing.md + 48,
  },
  viewAllFriends: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    gap: spacing.xs,
  },
  viewAllFriendsText: {
    ...typography.bodySmall,
    fontWeight: '500',
    color: colors.primary,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
  },
  quickAction: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  quickActionText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  logoutText: {
    ...typography.body,
    fontWeight: '500',
    color: colors.error,
  },
  memberSince: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: 'center',
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
