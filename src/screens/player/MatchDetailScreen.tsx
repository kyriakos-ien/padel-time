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
import { Button, Avatar, SkillBadge } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface MatchDetailScreenProps {
  navigation: any;
  route: any;
}

// Mock data - in real app this would come from route params or API
const matchData = {
  id: '1',
  courtName: 'Central Padel',
  courtAddress: '456 Main Street, Barcelona',
  date: 'Today',
  time: '20:00',
  duration: '1.5 hours',
  skillLevel: 'intermediate' as const,
  spotsLeft: 2,
  totalSpots: 4,
  pricePerPlayer: 12,
  organizer: {
    name: 'Maria Santos',
    matchesPlayed: 87,
    skillLevel: 'intermediate' as const,
  },
  players: [
    { id: '1', name: 'Maria Santos', isOrganizer: true },
    { id: '2', name: 'Carlos M.', isOrganizer: false },
  ],
  description: 'Friendly match for intermediate players. Looking for 2 more players to complete the team. All levels welcome but some experience preferred.',
};

export const MatchDetailScreen: React.FC<MatchDetailScreenProps> = ({
  navigation,
}) => {
  const emptySpots = matchData.totalSpots - matchData.players.length;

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
        <Text style={styles.headerTitle}>Match Details</Text>
        <TouchableOpacity style={styles.shareButton}>
          <Ionicons name="share-outline" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Match Info Card */}
        <View style={styles.matchCard}>
          <View style={styles.matchHeader}>
            <View style={styles.dateTimeContainer}>
              <View style={styles.dateBox}>
                <Text style={styles.dateDay}>
                  {matchData.date === 'Today' ? 'Today' : matchData.date}
                </Text>
                <Text style={styles.dateTime}>{matchData.time}</Text>
              </View>
            </View>
            <View style={styles.matchInfo}>
              <Text style={styles.courtName}>{matchData.courtName}</Text>
              <View style={styles.locationRow}>
                <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                <Text style={styles.courtAddress}>{matchData.courtAddress}</Text>
              </View>
              <View style={styles.durationRow}>
                <Ionicons name="time-outline" size={14} color={colors.textSecondary} />
                <Text style={styles.durationText}>{matchData.duration}</Text>
              </View>
            </View>
          </View>

          <View style={styles.skillRow}>
            <Text style={styles.skillLabel}>Skill level:</Text>
            <SkillBadge level={matchData.skillLevel} />
          </View>
        </View>

        {/* Organizer */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Organizer</Text>
          <View style={styles.organizerCard}>
            <Avatar name={matchData.organizer.name} size="medium" />
            <View style={styles.organizerInfo}>
              <Text style={styles.organizerName}>{matchData.organizer.name}</Text>
              <Text style={styles.organizerMatches}>
                {matchData.organizer.matchesPlayed} matches played
              </Text>
            </View>
            <SkillBadge level={matchData.organizer.skillLevel} />
          </View>
        </View>

        {/* Players */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Players ({matchData.players.length}/{matchData.totalSpots})
          </Text>
          <View style={styles.playersContainer}>
            {matchData.players.map((player) => (
              <View key={player.id} style={styles.playerItem}>
                <Avatar name={player.name} size="medium" />
                <Text style={styles.playerName}>{player.name}</Text>
                {player.isOrganizer && (
                  <View style={styles.organizerBadge}>
                    <Text style={styles.organizerBadgeText}>Host</Text>
                  </View>
                )}
              </View>
            ))}
            {[...Array(emptySpots)].map((_, index) => (
              <View key={`empty-${index}`} style={styles.playerItem}>
                <View style={styles.emptyAvatar}>
                  <Ionicons name="person-add" size={20} color={colors.textTertiary} />
                </View>
                <Text style={styles.emptyPlayerText}>Open spot</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Description */}
        {matchData.description && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>About this match</Text>
            <Text style={styles.description}>{matchData.description}</Text>
          </View>
        )}

        {/* Court Location */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Location</Text>
          <TouchableOpacity style={styles.mapPreview}>
            <Ionicons name="map" size={32} color={colors.textTertiary} />
            <Text style={styles.mapPreviewText}>View on map</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.bottomPadding} />
      </ScrollView>

      {/* Bottom Action */}
      <View style={styles.bottomAction}>
        <View style={styles.priceInfo}>
          <Text style={styles.priceAmount}>{matchData.pricePerPlayer}€</Text>
          <Text style={styles.priceLabel}>/player</Text>
        </View>
        <Button
          title="Join Match"
          onPress={() => {}}
          style={styles.joinButton}
        />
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
  shareButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchCard: {
    margin: spacing.lg,
    padding: spacing.lg,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
  },
  matchHeader: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  dateTimeContainer: {
    marginRight: spacing.md,
  },
  dateBox: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
  },
  dateDay: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textInverse,
    textTransform: 'uppercase',
  },
  dateTime: {
    ...typography.h3,
    color: colors.textInverse,
    fontWeight: '700',
  },
  matchInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  courtName: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: spacing.xs,
  },
  courtAddress: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  durationText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  skillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  skillLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginRight: spacing.sm,
  },
  section: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.md,
  },
  organizerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
  },
  organizerInfo: {
    flex: 1,
    marginLeft: spacing.md,
  },
  organizerName: {
    ...typography.body,
    fontWeight: '500',
    color: colors.text,
  },
  organizerMatches: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  playersContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  playerItem: {
    alignItems: 'center',
    width: 72,
  },
  playerName: {
    ...typography.caption,
    color: colors.text,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  organizerBadge: {
    backgroundColor: colors.primary + '20',
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    marginTop: 4,
  },
  organizerBadgeText: {
    ...typography.caption,
    fontSize: 10,
    color: colors.primary,
    fontWeight: '600',
  },
  emptyAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.backgroundTertiary,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPlayerText: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  mapPreview: {
    height: 120,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  mapPreviewText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
  bottomAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  priceInfo: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  priceAmount: {
    ...typography.h2,
    color: colors.text,
  },
  priceLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  joinButton: {
    minWidth: 140,
  },
});
