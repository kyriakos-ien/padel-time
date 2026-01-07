import React from 'react';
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
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface AchievementsScreenProps {
  navigation: any;
}

interface Achievement {
  id: string;
  icon: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedDate?: string;
  progress?: number;
  total?: number;
  color: string;
}

const allAchievements: Achievement[] = [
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
    icon: 'medal',
    title: 'Century',
    description: 'Play 100 matches',
    unlocked: false,
    progress: 45,
    total: 100,
    color: '#10B981',
  },
  {
    id: '4',
    icon: 'fitness',
    title: 'Marathon Player',
    description: 'Play 10 matches in one week',
    unlocked: true,
    unlockedDate: 'Mar 1, 2024',
    color: '#6366F1',
  },
  {
    id: '5',
    icon: 'sunny',
    title: 'Early Bird',
    description: 'Play 10 matches before 9 AM',
    unlocked: false,
    progress: 3,
    total: 10,
    color: '#F59E0B',
  },
  {
    id: '6',
    icon: 'moon',
    title: 'Night Owl',
    description: 'Play 10 matches after 9 PM',
    unlocked: true,
    unlockedDate: 'Feb 28, 2024',
    color: '#8B5CF6',
  },
  {
    id: '7',
    icon: 'people',
    title: 'Team Player',
    description: 'Play with 10 different partners',
    unlocked: true,
    unlockedDate: 'Mar 5, 2024',
    color: '#3B82F6',
  },
  {
    id: '8',
    icon: 'heart',
    title: 'Friendly',
    description: 'Add 20 friends',
    unlocked: false,
    progress: 12,
    total: 20,
    color: '#EC4899',
  },
  {
    id: '9',
    icon: 'chatbubbles',
    title: 'Social Butterfly',
    description: 'Join 10 public matches',
    unlocked: true,
    unlockedDate: 'Mar 10, 2024',
    color: '#14B8A6',
  },
  {
    id: '10',
    icon: 'megaphone',
    title: 'Match Maker',
    description: 'Create 5 public matches',
    unlocked: false,
    progress: 2,
    total: 5,
    color: '#F97316',
  },
  {
    id: '11',
    icon: 'hand-left',
    title: 'High Five',
    description: 'Give 50 post-match ratings',
    unlocked: false,
    progress: 28,
    total: 50,
    color: '#84CC16',
  },
  {
    id: '12',
    icon: 'star',
    title: 'Rising Star',
    description: 'Reach top 50 ranking',
    unlocked: true,
    unlockedDate: 'Apr 10, 2024',
    color: '#8B5CF6',
  },
  {
    id: '13',
    icon: 'trending-up',
    title: 'Level Up',
    description: 'Improve your skill level',
    unlocked: true,
    unlockedDate: 'Feb 5, 2024',
    color: '#22C55E',
  },
  {
    id: '14',
    icon: 'podium',
    title: 'Top 10',
    description: 'Reach top 10 in your region',
    unlocked: false,
    color: '#FBBF24',
  },
  {
    id: '15',
    icon: 'shield-checkmark',
    title: 'Defender',
    description: 'Win 20 matches as left-side player',
    unlocked: false,
    progress: 14,
    total: 20,
    color: '#0EA5E9',
  },
  {
    id: '16',
    icon: 'flash',
    title: 'Attacker',
    description: 'Win 20 matches as right-side player',
    unlocked: true,
    unlockedDate: 'Mar 22, 2024',
    color: '#EF4444',
  },
  {
    id: '17',
    icon: 'ribbon',
    title: 'Champion',
    description: 'Win a tournament',
    unlocked: false,
    color: '#F59E0B',
  },
  {
    id: '18',
    icon: 'calendar',
    title: 'Dedicated',
    description: 'Play every week for 3 months',
    unlocked: false,
    progress: 8,
    total: 12,
    color: '#6366F1',
  },
  {
    id: '19',
    icon: 'globe',
    title: 'Explorer',
    description: 'Play at 10 different courts',
    unlocked: true,
    unlockedDate: 'Apr 1, 2024',
    color: '#14B8A6',
  },
  {
    id: '20',
    icon: 'diamond',
    title: 'Premium Player',
    description: 'Reach 2000 ranking points',
    unlocked: false,
    progress: 1580,
    total: 2000,
    color: '#A855F7',
  },
];

interface AchievementCardProps {
  achievement: Achievement;
}

const AchievementCard: React.FC<AchievementCardProps> = ({ achievement }) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    scale.value = withSequence(withSpring(0.95), withSpring(1));

    if (achievement.unlocked) {
      Alert.alert(
        achievement.title,
        `${achievement.description}\n\nUnlocked: ${achievement.unlockedDate}`
      );
    } else if (achievement.progress !== undefined) {
      Alert.alert(
        achievement.title,
        `${achievement.description}\n\nProgress: ${achievement.progress}/${achievement.total}`
      );
    } else {
      Alert.alert(achievement.title, `${achievement.description}\n\nNot yet unlocked`);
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
            {
              backgroundColor: achievement.unlocked
                ? achievement.color + '20'
                : colors.backgroundTertiary,
            },
          ]}
        >
          <Ionicons
            name={achievement.icon as any}
            size={28}
            color={achievement.unlocked ? achievement.color : colors.textTertiary}
          />
        </View>
        <View style={styles.achievementContent}>
          <View style={styles.achievementHeader}>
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
              <Ionicons name="checkmark-circle" size={18} color={colors.secondary} />
            ) : (
              <Ionicons name="lock-closed" size={16} color={colors.textTertiary} />
            )}
          </View>
          <Text
            style={[
              styles.achievementDescription,
              !achievement.unlocked && styles.achievementDescriptionLocked,
            ]}
            numberOfLines={2}
          >
            {achievement.description}
          </Text>
          {!achievement.unlocked && achievement.progress !== undefined && (
            <View style={styles.progressContainer}>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${(achievement.progress / achievement.total!) * 100}%`,
                      backgroundColor: achievement.color,
                    },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                {achievement.progress}/{achievement.total}
              </Text>
            </View>
          )}
          {achievement.unlocked && (
            <Text style={styles.unlockedDate}>{achievement.unlockedDate}</Text>
          )}
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
};

export const AchievementsScreen: React.FC<AchievementsScreenProps> = ({
  navigation,
}) => {
  const unlockedCount = allAchievements.filter((a) => a.unlocked).length;
  const totalCount = allAchievements.length;
  const progressPercentage = Math.round((unlockedCount / totalCount) * 100);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Achievements</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Progress Summary */}
        <View style={styles.progressSummary}>
          <View style={styles.progressCircle}>
            <Text style={styles.progressPercentage}>{progressPercentage}%</Text>
          </View>
          <View style={styles.progressInfo}>
            <Text style={styles.progressTitle}>
              {unlockedCount} of {totalCount} Unlocked
            </Text>
            <Text style={styles.progressSubtitle}>
              Keep playing to unlock more achievements!
            </Text>
          </View>
        </View>

        {/* Achievements List */}
        <View style={styles.achievementsList}>
          {allAchievements.map((achievement) => (
            <AchievementCard key={achievement.id} achievement={achievement} />
          ))}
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  placeholder: {
    width: 40,
  },
  progressSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: spacing.lg,
    padding: spacing.lg,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
  },
  progressCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary + '20',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.primary,
  },
  progressPercentage: {
    ...typography.h3,
    fontWeight: '700',
    color: colors.primary,
  },
  progressInfo: {
    flex: 1,
    marginLeft: spacing.md,
  },
  progressTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  progressSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  achievementsList: {
    paddingHorizontal: spacing.lg,
  },
  achievementCard: {
    flexDirection: 'row',
    padding: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
  },
  achievementLocked: {
    opacity: 0.7,
  },
  achievementIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementContent: {
    flex: 1,
    marginLeft: spacing.md,
    justifyContent: 'center',
  },
  achievementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  achievementTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    flex: 1,
    marginRight: spacing.sm,
  },
  achievementTitleLocked: {
    color: colors.textSecondary,
  },
  achievementDescription: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  achievementDescriptionLocked: {
    color: colors.textTertiary,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 4,
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: colors.border,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    ...typography.caption,
    color: colors.textSecondary,
    minWidth: 45,
    textAlign: 'right',
  },
  unlockedDate: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
