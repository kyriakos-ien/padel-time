import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../constants/theme';

export type Team = 'TEAM1' | 'TEAM2';

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  isCurrentUser?: boolean;
}

export interface TeamSlot {
  team: Team;
  position: 0 | 1; // 0 = left/top position, 1 = right/bottom position
  player: Player | null;
}

interface CourtTeamSelectorProps {
  slots: TeamSlot[];
  currentUserId?: string;
  selectedTeam?: Team;
  onSelectTeam: (team: Team) => void;
  onSwitchTeam?: () => void;
  disabled?: boolean;
  isCreator?: boolean;
}

export const CourtTeamSelector: React.FC<CourtTeamSelectorProps> = ({
  slots,
  currentUserId,
  selectedTeam,
  onSelectTeam,
  onSwitchTeam,
  disabled = false,
  isCreator = false,
}) => {
  const team1Slots = slots.filter(s => s.team === 'TEAM1');
  const team2Slots = slots.filter(s => s.team === 'TEAM2');

  const team1Count = team1Slots.filter(s => s.player !== null).length;
  const team2Count = team2Slots.filter(s => s.player !== null).length;

  const isUserInGame = slots.some(s => s.player?.id === currentUserId);
  const userTeam = slots.find(s => s.player?.id === currentUserId)?.team;

  const canJoinTeam1 = team1Count < 2 && !isUserInGame;
  const canJoinTeam2 = team2Count < 2 && !isUserInGame;
  const canSwitch = isUserInGame && !disabled && (team1Count + team2Count < 4);

  const renderPlayerSlot = (slot: TeamSlot, isLeft: boolean) => {
    const isCurrentUser = slot.player?.id === currentUserId;
    const isEmpty = slot.player === null;
    const canSelect = isEmpty && !disabled && (
      (slot.team === 'TEAM1' && canJoinTeam1) ||
      (slot.team === 'TEAM2' && canJoinTeam2)
    );

    return (
      <TouchableOpacity
        key={`${slot.team}-${slot.position}`}
        style={[
          styles.playerSlot,
          isLeft ? styles.playerSlotLeft : styles.playerSlotRight,
          isEmpty && styles.playerSlotEmpty,
          isEmpty && canSelect && styles.playerSlotSelectable,
          isCurrentUser && styles.playerSlotCurrentUser,
          selectedTeam === slot.team && isEmpty && styles.playerSlotSelected,
        ]}
        onPress={() => {
          if (canSelect) {
            onSelectTeam(slot.team);
          }
        }}
        disabled={!canSelect}
        activeOpacity={canSelect ? 0.7 : 1}
      >
        {slot.player ? (
          <>
            {slot.player.avatarUrl ? (
              <Image
                source={{ uri: slot.player.avatarUrl }}
                style={styles.playerAvatar}
              />
            ) : (
              <View style={[styles.playerAvatar, styles.playerAvatarPlaceholder]}>
                <Text style={styles.playerInitials}>
                  {slot.player.firstName.charAt(0)}
                  {slot.player.lastName.charAt(0)}
                </Text>
              </View>
            )}
            <Text style={styles.playerName} numberOfLines={1}>
              {slot.player.firstName}
            </Text>
            {isCurrentUser && (
              <View style={styles.youBadge}>
                <Text style={styles.youBadgeText}>You</Text>
              </View>
            )}
          </>
        ) : (
          <>
            <View style={[styles.playerAvatar, styles.emptyAvatar]}>
              {canSelect ? (
                <Ionicons name="add" size={24} color={colors.primary} />
              ) : (
                <Ionicons name="person-outline" size={20} color={colors.textTertiary} />
              )}
            </View>
            <Text style={styles.emptyText}>
              {canSelect ? 'Join here' : 'Empty'}
            </Text>
          </>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Court visualization */}
      <View style={styles.court}>
        {/* Net / Divider */}
        <View style={styles.netContainer}>
          <View style={styles.netLine} />
          <View style={styles.netLabel}>
            <Text style={styles.netLabelText}>NET</Text>
          </View>
          <View style={styles.netLine} />
        </View>

        {/* Team 1 (Top/Your Team) */}
        <View style={styles.teamSection}>
          <View style={styles.teamHeader}>
            <Text style={styles.teamLabel}>Team A</Text>
            <Text style={styles.teamCount}>{team1Count}/2</Text>
          </View>
          <View style={styles.teamPlayers}>
            {team1Slots.map((slot, index) => renderPlayerSlot(slot, index === 0))}
          </View>
        </View>

        {/* Team 2 (Bottom/Opponent Team) */}
        <View style={styles.teamSection}>
          <View style={styles.teamHeader}>
            <Text style={styles.teamLabel}>Team B</Text>
            <Text style={styles.teamCount}>{team2Count}/2</Text>
          </View>
          <View style={styles.teamPlayers}>
            {team2Slots.map((slot, index) => renderPlayerSlot(slot, index === 0))}
          </View>
        </View>
      </View>

      {/* Switch Team Button */}
      {canSwitch && onSwitchTeam && (
        <TouchableOpacity
          style={styles.switchButton}
          onPress={onSwitchTeam}
          activeOpacity={0.7}
        >
          <Ionicons name="swap-horizontal" size={18} color={colors.primary} />
          <Text style={styles.switchButtonText}>Switch to {userTeam === 'TEAM1' ? 'Team B' : 'Team A'}</Text>
        </TouchableOpacity>
      )}

      {/* Info text */}
      {!isUserInGame && !disabled && (
        <Text style={styles.infoText}>
          Tap an empty slot to join that team
        </Text>
      )}

      {isCreator && (
        <View style={styles.creatorBadge}>
          <Ionicons name="star" size={14} color={colors.warning} />
          <Text style={styles.creatorBadgeText}>You're the game creator (Team A)</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: spacing.md,
  },
  court: {
    backgroundColor: '#2D5A27', // Padel court green
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    overflow: 'hidden',
  },
  netContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.md,
  },
  netLine: {
    flex: 1,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  netLabel: {
    paddingHorizontal: spacing.md,
  },
  netLabelText: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.7)',
    fontWeight: '600',
    letterSpacing: 2,
  },
  teamSection: {
    marginVertical: spacing.sm,
  },
  teamHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  teamLabel: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
  },
  teamCount: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  teamPlayers: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: spacing.md,
  },
  playerSlot: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    minHeight: 100,
  },
  playerSlotLeft: {},
  playerSlotRight: {},
  playerSlotEmpty: {
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderStyle: 'dashed',
    backgroundColor: 'transparent',
  },
  playerSlotSelectable: {
    borderColor: colors.primary,
    borderStyle: 'solid',
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
  },
  playerSlotCurrentUser: {
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
  },
  playerSlotSelected: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(59, 130, 246, 0.25)',
  },
  playerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginBottom: spacing.xs,
  },
  playerAvatarPlaceholder: {
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerInitials: {
    ...typography.body,
    fontWeight: '600',
    color: colors.primary,
  },
  emptyAvatar: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  playerName: {
    ...typography.caption,
    fontWeight: '500',
    color: colors.textInverse,
    textAlign: 'center',
  },
  emptyText: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  youBadge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  youBadgeText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
    color: colors.textInverse,
  },
  switchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.primaryLight + '20',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  switchButtonText: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.primary,
  },
  infoText: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  creatorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
    paddingVertical: spacing.xs,
  },
  creatorBadgeText: {
    ...typography.caption,
    color: colors.warning,
    fontWeight: '500',
  },
});
