import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { matchResultsApi, eventsApi, getErrorMessage } from '../../services/api';
import { MatchResult, MatchResultScore } from '../../services/api/matchResults';
import { GameEvent } from '../../services/api/types';
import { useAuth } from '../../contexts/AuthContext';

interface ConfirmResultScreenProps {
  navigation: any;
  route: {
    params: {
      matchResultId: string;
    };
  };
}

export const ConfirmResultScreen: React.FC<ConfirmResultScreenProps> = ({
  navigation,
  route,
}) => {
  const { matchResultId } = route.params;
  const { user } = useAuth();
  const currentUserId = user?.id;

  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [event, setEvent] = useState<GameEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMatchResult();
  }, [matchResultId]);

  const fetchMatchResult = async () => {
    try {
      setLoading(true);
      setError(null);

      const result = await matchResultsApi.getMatchResult(matchResultId);
      setMatchResult(result);

      // Fetch event details if available
      if (result.event_id) {
        try {
          const eventData = await eventsApi.getEvent(result.event_id);
          setEvent(eventData);
        } catch (err) {
          // Event might not be accessible, that's okay
          console.warn('Could not fetch event details:', err);
        }
      }
    } catch (err: any) {
      const errorMessage = getErrorMessage(err);
      setError(errorMessage);
      Alert.alert('Error', errorMessage, [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!matchResult) return;

    Alert.alert(
      'Confirm Match Result',
      'Are you sure you want to confirm this match result? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: 'destructive',
          onPress: async () => {
            try {
              setConfirming(true);
              setError(null);

              await matchResultsApi.confirmMatchResult(matchResultId);

              Alert.alert(
                'Success',
                'Match result confirmed successfully!',
                [
                  {
                    text: 'OK',
                    onPress: () => {
                      navigation.goBack();
                    },
                  },
                ]
              );
            } catch (err: any) {
              const errorMessage = getErrorMessage(err);
              setError(errorMessage);
              Alert.alert('Confirmation Failed', errorMessage);
            } finally {
              setConfirming(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading match result...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !matchResult) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={48} color={colors.error} />
          <Text style={styles.errorText}>{error || 'Match result not found'}</Text>
          <Button
            title="Go Back"
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          />
        </View>
      </SafeAreaView>
    );
  }

  const score = matchResult.score as MatchResultScore;
  const isConfirmed = matchResult.status === 'CONFIRMED';
  const alreadyConfirmed = matchResult.confirmed_by_user_ids.includes(currentUserId || '');

  // Determine if user can confirm (must be from opposing team)
  const userTeam = score.team1.includes(currentUserId || '') ? 'team1' : score.team2.includes(currentUserId || '') ? 'team2' : null;
  const submitterTeam = score.team1.includes(matchResult.submitted_by_user_id) ? 'team1' : 'team2';
  const canConfirm = !isConfirmed && !alreadyConfirmed && userTeam !== null && userTeam !== submitterTeam;

  // Get participant names (from event if available)
  const getPlayerName = (userId: string): string => {
    if (event?.participants) {
      const participant = event.participants.find(p => p.user_id === userId);
      if (participant?.user) {
        return `${participant.user.first_name} ${participant.user.last_name}`;
      }
    }
    return 'Unknown Player';
  };

  // Calculate winner
  let team1Wins = 0;
  let team2Wins = 0;
  for (const set of score.sets) {
    if (set.team1_score > set.team2_score) team1Wins++;
    else if (set.team2_score > set.team1_score) team2Wins++;
  }
  const winner = team1Wins === 2 ? 'team1' : 'team2';

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          disabled={confirming}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Confirm Match Result</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Status Badge */}
        <Card style={styles.statusCard}>
          <View style={[styles.statusBadge, isConfirmed && styles.statusBadgeConfirmed]}>
            <Ionicons
              name={isConfirmed ? 'checkmark-circle' : 'time'}
              size={20}
              color={isConfirmed ? colors.success : colors.warning}
            />
            <Text style={[styles.statusText, isConfirmed && styles.statusTextConfirmed]}>
              {isConfirmed ? 'Confirmed' : 'Pending Confirmation'}
            </Text>
          </View>
          {!isConfirmed && (
            <Text style={styles.statusSubtext}>
              Waiting for opponent team confirmation
            </Text>
          )}
        </Card>

        {/* Match Info */}
        {event && (
          <Card style={styles.matchInfoCard}>
            <View style={styles.matchInfoRow}>
              <Ionicons name="calendar" size={20} color={colors.textSecondary} />
              <Text style={styles.matchInfoText}>
                {event.slot?.start_at
                  ? new Date(event.slot.start_at).toLocaleDateString()
                  : 'N/A'}
              </Text>
            </View>
            <View style={styles.matchInfoRow}>
              <Ionicons name="location" size={20} color={colors.textSecondary} />
              <Text style={styles.matchInfoText}>
                {event.club?.name || 'Unknown Club'} - {event.court?.name || 'Unknown Court'}
              </Text>
            </View>
          </Card>
        )}

        {/* Teams */}
        <Card style={styles.teamsCard}>
          <Text style={styles.sectionTitle}>Teams</Text>

          <View style={styles.teamContainer}>
            <View style={[styles.teamSection, winner === 'team1' && styles.winnerTeam]}>
              <View style={styles.teamHeader}>
                <Text style={styles.teamLabel}>
                  Team 1 {winner === 'team1' && '🏆'}
                </Text>
              </View>
              {score.team1.map((playerId, index) => (
                <View key={index} style={styles.playerRow}>
                  <View style={styles.playerAvatar}>
                    <Text style={styles.playerInitials}>
                      {getPlayerName(playerId)
                        .split(' ')
                        .map(n => n[0])
                        .join('')
                        .toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.playerName}>{getPlayerName(playerId)}</Text>
                  {playerId === currentUserId && (
                    <Text style={styles.youLabel}> (You)</Text>
                  )}
                </View>
              ))}
            </View>

            <View style={[styles.teamSection, winner === 'team2' && styles.winnerTeam]}>
              <View style={styles.teamHeader}>
                <Text style={styles.teamLabel}>
                  Team 2 {winner === 'team2' && '🏆'}
                </Text>
              </View>
              {score.team2.map((playerId, index) => (
                <View key={index} style={styles.playerRow}>
                  <View style={styles.playerAvatar}>
                    <Text style={styles.playerInitials}>
                      {getPlayerName(playerId)
                        .split(' ')
                        .map(n => n[0])
                        .join('')
                        .toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.playerName}>{getPlayerName(playerId)}</Text>
                  {playerId === currentUserId && (
                    <Text style={styles.youLabel}> (You)</Text>
                  )}
                </View>
              ))}
            </View>
          </View>
        </Card>

        {/* Score */}
        <Card style={styles.scoreCard}>
          <Text style={styles.sectionTitle}>Match Score</Text>

          {score.sets.map((set, index) => (
            <View key={index} style={styles.setRow}>
              <Text style={styles.setLabel}>Set {index + 1}</Text>
              <View style={styles.setScore}>
                <Text
                  style={[
                    styles.scoreText,
                    set.team1_score > set.team2_score && styles.winnerScore,
                  ]}
                >
                  {set.team1_score}
                </Text>
                <Text style={styles.scoreSeparator}>-</Text>
                <Text
                  style={[
                    styles.scoreText,
                    set.team2_score > set.team1_score && styles.winnerScore,
                  ]}
                >
                  {set.team2_score}
                </Text>
              </View>
            </View>
          ))}

          <View style={styles.finalScore}>
            <Text style={styles.finalScoreLabel}>Final Score</Text>
            <Text style={styles.finalScoreValue}>
              {team1Wins} - {team2Wins}
            </Text>
          </View>
        </Card>

        {/* Submission Info */}
        <Card style={styles.infoCard}>
          <Text style={styles.sectionTitle}>Submitted By</Text>
          <Text style={styles.infoText}>
            {getPlayerName(matchResult.submitted_by_user_id)}
          </Text>
          <Text style={styles.infoSubtext}>
            {new Date(matchResult.created_at).toLocaleString()}
          </Text>
        </Card>

        {/* Cannot Confirm Message */}
        {!canConfirm && !isConfirmed && (
          <Card style={styles.warningCard}>
            <View style={styles.warningHeader}>
              <Ionicons name="information-circle" size={20} color={colors.warning} />
              <Text style={styles.warningText}>
                {alreadyConfirmed
                  ? 'You have already confirmed this match result'
                  : userTeam === submitterTeam
                  ? 'You cannot confirm your own team\'s submission'
                  : 'You are not eligible to confirm this match result'}
              </Text>
            </View>
          </Card>
        )}
      </ScrollView>

      {/* Confirm Button */}
      {canConfirm && (
        <View style={styles.footer}>
          <Button
            title={confirming ? 'Confirming...' : 'Confirm Result'}
            onPress={handleConfirm}
            disabled={confirming || isConfirmed}
            size="large"
            style={styles.confirmButton}
          />
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  errorText: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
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
  headerTitle: {
    ...typography.h3,
    color: colors.text,
  },
  headerSpacer: {
    width: 40,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  statusCard: {
    margin: spacing.md,
    padding: spacing.md,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.warning + '15',
    borderRadius: borderRadius.md,
    alignSelf: 'flex-start',
  },
  statusBadgeConfirmed: {
    backgroundColor: colors.success + '15',
  },
  statusText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.warning,
  },
  statusTextConfirmed: {
    color: colors.success,
  },
  statusSubtext: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  matchInfoCard: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  matchInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  matchInfoText: {
    ...typography.body,
    color: colors.text,
  },
  teamsCard: {
    margin: spacing.md,
    padding: spacing.md,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.md,
  },
  teamContainer: {
    gap: spacing.md,
  },
  teamSection: {
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  winnerTeam: {
    borderColor: colors.success,
    backgroundColor: colors.success + '10',
  },
  teamHeader: {
    marginBottom: spacing.sm,
  },
  teamLabel: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  playerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playerInitials: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.primary,
  },
  playerName: {
    ...typography.bodySmall,
    color: colors.text,
    flex: 1,
  },
  youLabel: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  scoreCard: {
    margin: spacing.md,
    padding: spacing.md,
  },
  setRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  setLabel: {
    ...typography.body,
    fontWeight: '500',
    color: colors.text,
  },
  setScore: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  scoreText: {
    ...typography.h2,
    color: colors.text,
    minWidth: 30,
    textAlign: 'center',
  },
  winnerScore: {
    color: colors.success,
    fontWeight: '700',
  },
  scoreSeparator: {
    ...typography.body,
    color: colors.textSecondary,
  },
  finalScore: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 2,
    borderTopColor: colors.border,
    alignItems: 'center',
  },
  finalScoreLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  finalScoreValue: {
    ...typography.h1,
    color: colors.text,
  },
  infoCard: {
    margin: spacing.md,
    padding: spacing.md,
  },
  infoText: {
    ...typography.body,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  infoSubtext: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  warningCard: {
    margin: spacing.md,
    marginBottom: spacing.xl,
    padding: spacing.md,
    backgroundColor: colors.warning + '15',
    borderLeftWidth: 4,
    borderLeftColor: colors.warning,
  },
  warningHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  warningText: {
    ...typography.bodySmall,
    color: colors.warning,
    flex: 1,
  },
  footer: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  confirmButton: {
    width: '100%',
  },
});
