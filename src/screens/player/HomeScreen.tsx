import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Section, Avatar, SkillBadge } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface HomeScreenProps {
  navigation: any;
}

// Mock data for UI display
const upcomingMatches = [
  {
    id: '1',
    courtName: 'Padel Club Barcelona',
    date: 'Today',
    time: '18:00',
    playersNeeded: 1,
    players: [
      { name: 'Carlos M.' },
      { name: 'Miguel R.' },
      { name: 'You' },
    ],
  },
];

const nearbyCourts = [
  {
    id: '1',
    name: 'Padel Club Barcelona',
    distance: '1.2 km',
    rating: 4.8,
    price: 24,
    image: null,
  },
  {
    id: '2',
    name: 'Central Padel',
    distance: '2.5 km',
    rating: 4.6,
    price: 20,
    image: null,
  },
];

const openMatches = [
  {
    id: '1',
    courtName: 'Central Padel',
    date: 'Today',
    time: '20:00',
    skillLevel: 'intermediate' as const,
    spotsLeft: 2,
    totalSpots: 4,
    pricePerPlayer: 12,
    organizer: 'Maria S.',
  },
  {
    id: '2',
    courtName: 'Sport Center Elite',
    date: 'Tomorrow',
    time: '10:00',
    skillLevel: 'advanced' as const,
    spotsLeft: 1,
    totalSpots: 4,
    pricePerPlayer: 15,
    organizer: 'Pedro L.',
  },
  {
    id: '3',
    courtName: 'Beach Padel Club',
    date: 'Tomorrow',
    time: '18:30',
    skillLevel: 'beginner' as const,
    spotsLeft: 3,
    totalSpots: 4,
    pricePerPlayer: 10,
    organizer: 'Ana K.',
  },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Good morning</Text>
            <Text style={styles.userName}>John</Text>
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

        {/* Upcoming Matches */}
        <Section
          title="Upcoming Matches"
          actionLabel="See all"
          onAction={() => {}}
          style={styles.section}
        >
          {upcomingMatches.map((match) => (
            <Card
              key={match.id}
              style={styles.matchCard}
              onPress={() => navigation.navigate('MatchDetail', { matchId: match.id })}
            >
              <View style={styles.matchHeader}>
                <View style={styles.matchInfo}>
                  <Text style={styles.matchCourt}>{match.courtName}</Text>
                  <View style={styles.matchTime}>
                    <Ionicons
                      name="time-outline"
                      size={14}
                      color={colors.textSecondary}
                    />
                    <Text style={styles.matchTimeText}>
                      {match.date} at {match.time}
                    </Text>
                  </View>
                </View>
                <View style={styles.playersNeeded}>
                  <Text style={styles.playersNeededText}>
                    {match.playersNeeded} spot left
                  </Text>
                </View>
              </View>
              <View style={styles.matchPlayers}>
                <View style={styles.playerAvatars}>
                  {match.players.map((player, index) => (
                    <View
                      key={index}
                      style={[styles.playerAvatar, { marginLeft: index > 0 ? -10 : 0 }]}
                    >
                      <Avatar name={player.name} size="small" />
                    </View>
                  ))}
                </View>
                <Text style={styles.playerNames}>
                  {match.players.map((p) => p.name).join(', ')}
                </Text>
              </View>
            </Card>
          ))}
        </Section>

        {/* Nearby Courts */}
        <Section
          title="Nearby Courts"
          actionLabel="View map"
          onAction={() => navigation.navigate('Courts')}
          style={styles.section}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.courtsScroll}
          >
            {nearbyCourts.map((court) => (
              <Card
                key={court.id}
                style={styles.courtCard}
                onPress={() => navigation.navigate('CourtDetail', { courtId: court.id })}
              >
                <View style={styles.courtImage}>
                  <Ionicons name="tennisball" size={32} color={colors.textTertiary} />
                </View>
                <Text style={styles.courtName}>{court.name}</Text>
                <View style={styles.courtDetails}>
                  <View style={styles.courtRating}>
                    <Ionicons name="star" size={14} color="#FBBF24" />
                    <Text style={styles.courtRatingText}>{court.rating}</Text>
                  </View>
                  <Text style={styles.courtDistance}>{court.distance}</Text>
                </View>
                <Text style={styles.courtPrice}>{court.price}€/hr</Text>
              </Card>
            ))}
          </ScrollView>
        </Section>

        {/* Open Matches */}
        <Section
          title="Open Matches"
          actionLabel="See all"
          onAction={() => navigation.navigate('FindPlayers')}
          style={styles.section}
        >
          {openMatches.map((match) => (
            <Card
              key={match.id}
              style={styles.openMatchCard}
              onPress={() => navigation.navigate('MatchDetail', { matchId: match.id })}
            >
              <View style={styles.openMatchHeader}>
                <View style={styles.openMatchInfo}>
                  <Text style={styles.openMatchCourt}>{match.courtName}</Text>
                  <View style={styles.openMatchTime}>
                    <Ionicons
                      name="time-outline"
                      size={14}
                      color={colors.textSecondary}
                    />
                    <Text style={styles.openMatchTimeText}>
                      {match.date} at {match.time}
                    </Text>
                  </View>
                </View>
                <SkillBadge level={match.skillLevel} />
              </View>
              <View style={styles.openMatchFooter}>
                <View style={styles.openMatchSpots}>
                  <View style={styles.spotsIndicator}>
                    {[...Array(match.totalSpots)].map((_, i) => (
                      <View
                        key={i}
                        style={[
                          styles.spotDot,
                          i < match.totalSpots - match.spotsLeft && styles.spotDotFilled,
                        ]}
                      />
                    ))}
                  </View>
                  <Text style={styles.spotsText}>
                    {match.spotsLeft} {match.spotsLeft === 1 ? 'spot' : 'spots'} left
                  </Text>
                </View>
                <View style={styles.openMatchPrice}>
                  <Text style={styles.priceAmount}>{match.pricePerPlayer}€</Text>
                  <Text style={styles.priceLabel}>/player</Text>
                </View>
              </View>
            </Card>
          ))}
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
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  courtRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  courtRatingText: {
    ...typography.caption,
    color: colors.text,
    fontWeight: '500',
  },
  courtDistance: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  courtPrice: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.primary,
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
  openMatchPrice: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  priceAmount: {
    ...typography.h3,
    color: colors.primary,
  },
  priceLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
