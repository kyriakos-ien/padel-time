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
import { eventsApi, matchResultsApi, getErrorMessage } from '../../services/api';
import { GameEvent, EventParticipant } from '../../services/api/types';
import { SubmitMatchResultRequest, SetScore } from '../../services/api/matchResults';
import { useAuth } from '../../contexts/AuthContext';

interface SubmitResultScreenProps {
  navigation: any;
  route: {
    params: {
      eventId: string;
    };
  };
}

export const SubmitResultScreen: React.FC<SubmitResultScreenProps> = ({
  navigation,
  route,
}) => {
  const { eventId } = route.params;
  const { user } = useAuth();
  const currentUserId = user?.id;

  const [event, setEvent] = useState<GameEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Team assignment state
  const [team1Players, setTeam1Players] = useState<string[]>([]);
  const [team2Players, setTeam2Players] = useState<string[]>([]);

  // Score state
  const [sets, setSets] = useState<SetScore[]>([
    { team1_score: 0, team2_score: 0 },
    { team1_score: 0, team2_score: 0 },
  ]);

  // Deadline countdown
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [deadlinePassed, setDeadlinePassed] = useState(false);

  useEffect(() => {
    fetchEventDetails();
  }, [eventId]);

  useEffect(() => {
    if (event && (event as any).submission_deadline) {
      const interval = setInterval(() => {
        const deadline = new Date((event as any).submission_deadline);
        const now = new Date();
        const remaining = deadline.getTime() - now.getTime();

        if (remaining <= 0) {
          setDeadlinePassed(true);
          setTimeRemaining(0);
          clearInterval(interval);
        } else {
          setTimeRemaining(remaining);
        }
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [event]);

  const fetchEventDetails = async () => {
    try {
      setLoading(true);
      setError(null);

      // Try to get event by ID first
      let eventData: GameEvent | null = null;
      try {
        eventData = await eventsApi.getEvent(eventId);
      } catch (err: any) {
        // If not found, try getting from my events
        const myEvents = await eventsApi.getMyEvents();
        eventData = myEvents.find(e => e.id === eventId) || null;
      }

      if (!eventData) {
        throw new Error('Event not found');
      }

      setEvent(eventData as any);

      // Initialize team assignment with participants
      const participants = eventData.participants || [];
      if (participants.length === 4) {
        // Default: creator's team (TEAM1) gets first 2 participants
        const creatorTeam = participants.filter(p => p.team === 'TEAM1').map(p => p.user_id);
        const otherTeam = participants.filter(p => p.team === 'TEAM2').map(p => p.user_id);
        
        if (creatorTeam.length === 2 && otherTeam.length === 2) {
          setTeam1Players(creatorTeam);
          setTeam2Players(otherTeam);
        } else {
          // If teams not assigned, default split
          setTeam1Players(participants.slice(0, 2).map(p => p.user_id));
          setTeam2Players(participants.slice(2, 4).map(p => p.user_id));
        }
      }
    } catch (err: any) {
      setError(getErrorMessage(err));
      Alert.alert('Error', getErrorMessage(err), [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handlePlayerToggle = (playerId: string, currentTeam: 'team1' | 'team2' | null) => {
    if (currentTeam === 'team1') {
      // Move to team2 if space available
      if (team2Players.length < 2) {
        setTeam1Players(team1Players.filter(id => id !== playerId));
        setTeam2Players([...team2Players, playerId]);
      }
    } else if (currentTeam === 'team2') {
      // Move to team1 if space available
      if (team1Players.length < 2) {
        setTeam2Players(team2Players.filter(id => id !== playerId));
        setTeam1Players([...team1Players, playerId]);
      }
    } else {
      // Player not assigned, add to team with space
      if (team1Players.length < 2) {
        setTeam1Players([...team1Players, playerId]);
      } else if (team2Players.length < 2) {
        setTeam2Players([...team2Players, playerId]);
      }
    }
  };

  const updateSetScore = (setIndex: number, team: 'team1' | 'team2', score: number) => {
    if (score < 0 || score > 7) return;

    const newSets = [...sets];
    newSets[setIndex] = {
      ...newSets[setIndex],
      [`${team}_score`]: score,
    };
    setSets(newSets);
  };

  const validateSubmission = (): string | null => {
    // Check team assignment
    if (team1Players.length !== 2 || team2Players.length !== 2) {
      return 'Each team must have exactly 2 players';
    }

    const allPlayers = [...team1Players, ...team2Players];
    if (new Set(allPlayers).size !== 4) {
      return 'Each player can only be in one team';
    }

    // Check if current user is in one of the teams
    if (!currentUserId || (!team1Players.includes(currentUserId) && !team2Players.includes(currentUserId))) {
      return 'You must be in one of the teams';
    }

    // Check sets
    const validSets = sets.filter(s => s.team1_score > 0 || s.team2_score > 0);
    if (validSets.length < 2) {
      return 'At least 2 sets are required';
    }

    if (validSets.length > 3) {
      return 'Maximum 3 sets allowed';
    }

    // Validate each set
    for (const set of validSets) {
      if (set.team1_score === set.team2_score) {
        return 'Sets cannot be tied';
      }
      if (set.team1_score < 0 || set.team1_score > 7 || set.team2_score < 0 || set.team2_score > 7) {
        return 'Scores must be between 0 and 7';
      }
    }

    // Check that one team wins 2 sets
    let team1Wins = 0;
    let team2Wins = 0;
    for (const set of validSets) {
      if (set.team1_score > set.team2_score) team1Wins++;
      else if (set.team2_score > set.team1_score) team2Wins++;
    }

    if (team1Wins !== 2 && team2Wins !== 2) {
      return 'One team must win exactly 2 sets';
    }

    return null;
  };

  const handleSubmit = async () => {
    const validationError = validateSubmission();
    if (validationError) {
      Alert.alert('Validation Error', validationError);
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      const validSets = sets.filter(s => s.team1_score > 0 || s.team2_score > 0);
      const submissionData: SubmitMatchResultRequest = {
        team1: team1Players,
        team2: team2Players,
        sets: validSets,
      };

      await matchResultsApi.submitMatchResult(eventId, submissionData);

      Alert.alert(
        'Success',
        'Match result submitted successfully!',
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
      Alert.alert('Submission Failed', errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimeRemaining = (ms: number): string => {
    const hours = Math.floor(ms / (1000 * 60 * 60));
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading event details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!event) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={48} color={colors.error} />
          <Text style={styles.errorText}>Event not found</Text>
          <Button
            title="Go Back"
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          />
        </View>
      </SafeAreaView>
    );
  }

  const participants = event.participants || [];
  const slot = (event as any).bookings?.court_slots || event.slot;
  const club = event.club || (event as any).clubs;
  const court = event.court || (event as any).courts;

  const isSubmissionValid = validateSubmission() === null;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          disabled={submitting}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Submit Match Result</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Match Info */}
        <Card style={styles.matchInfoCard}>
          <View style={styles.matchInfoRow}>
            <Ionicons name="calendar" size={20} color={colors.textSecondary} />
            <Text style={styles.matchInfoText}>
              {slot?.start_at ? new Date(slot.start_at).toLocaleDateString() : 'N/A'}
            </Text>
          </View>
          <View style={styles.matchInfoRow}>
            <Ionicons name="time" size={20} color={colors.textSecondary} />
            <Text style={styles.matchInfoText}>
              {slot?.start_at
                ? `${new Date(slot.start_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - ${new Date(slot.end_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                : 'N/A'}
            </Text>
          </View>
          <View style={styles.matchInfoRow}>
            <Ionicons name="location" size={20} color={colors.textSecondary} />
            <Text style={styles.matchInfoText}>
              {club?.name || 'Unknown Club'} - {court?.name || 'Unknown Court'}
            </Text>
          </View>
        </Card>

        {/* Deadline Warning */}
        {(timeRemaining !== null || deadlinePassed) && (
          <Card style={[styles.deadlineCard, deadlinePassed && styles.deadlineCardExpired]}>
            <View style={styles.deadlineHeader}>
              <Ionicons
                name={deadlinePassed ? 'alert-circle' : 'time'}
                size={20}
                color={deadlinePassed ? colors.error : colors.warning}
              />
              <Text style={[styles.deadlineText, deadlinePassed && styles.deadlineTextExpired]}>
                {deadlinePassed
                  ? 'Submission deadline has passed'
                  : `Time remaining: ${formatTimeRemaining(timeRemaining!)}`}
              </Text>
            </View>
          </Card>
        )}

        {/* Team Selection */}
        <Card style={styles.teamCard}>
          <Text style={styles.sectionTitle}>Assign Teams</Text>
          <Text style={styles.sectionSubtitle}>Tap players to assign them to teams</Text>

          <View style={styles.teamsContainer}>
            {/* Team 1 */}
            <View style={styles.teamColumn}>
              <Text style={styles.teamLabel}>Team 1 ({team1Players.length}/2)</Text>
              {participants.map(p => {
                const isInTeam1 = team1Players.includes(p.user_id);
                const isInTeam2 = team2Players.includes(p.user_id);
                const isCurrentUser = p.user_id === currentUserId;
                const playerName = p.user
                  ? `${p.user.first_name} ${p.user.last_name}`
                  : 'Unknown Player';

                if (isInTeam1) {
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.playerChip, styles.playerChipTeam1, isCurrentUser && styles.playerChipCurrentUser]}
                      onPress={() => handlePlayerToggle(p.user_id, 'team1')}
                      disabled={submitting}
                    >
                      <Text style={styles.playerChipText}>{playerName}</Text>
                      {isCurrentUser && <Text style={styles.youLabel}> (You)</Text>}
                    </TouchableOpacity>
                  );
                }
                return null;
              })}
              {team1Players.length < 2 && (
                <View style={styles.placeholderChip}>
                  <Text style={styles.placeholderText}>Tap player below</Text>
                </View>
              )}
            </View>

            {/* Team 2 */}
            <View style={styles.teamColumn}>
              <Text style={styles.teamLabel}>Team 2 ({team2Players.length}/2)</Text>
              {participants.map(p => {
                const isInTeam1 = team1Players.includes(p.user_id);
                const isInTeam2 = team2Players.includes(p.user_id);
                const isCurrentUser = p.user_id === currentUserId;
                const playerName = p.user
                  ? `${p.user.first_name} ${p.user.last_name}`
                  : 'Unknown Player';

                if (isInTeam2) {
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.playerChip, styles.playerChipTeam2, isCurrentUser && styles.playerChipCurrentUser]}
                      onPress={() => handlePlayerToggle(p.user_id, 'team2')}
                      disabled={submitting}
                    >
                      <Text style={styles.playerChipText}>{playerName}</Text>
                      {isCurrentUser && <Text style={styles.youLabel}> (You)</Text>}
                    </TouchableOpacity>
                  );
                }
                return null;
              })}
              {team2Players.length < 2 && (
                <View style={styles.placeholderChip}>
                  <Text style={styles.placeholderText}>Tap player below</Text>
                </View>
              )}
            </View>
          </View>

          {/* Unassigned Players */}
          {participants.filter(
            p => !team1Players.includes(p.user_id) && !team2Players.includes(p.user_id)
          ).length > 0 && (
            <View style={styles.unassignedSection}>
              <Text style={styles.unassignedLabel}>Assign players:</Text>
              <View style={styles.unassignedPlayers}>
                {participants
                  .filter(p => !team1Players.includes(p.user_id) && !team2Players.includes(p.user_id))
                  .map(p => {
                    const isCurrentUser = p.user_id === currentUserId;
                    const playerName = p.user
                      ? `${p.user.first_name} ${p.user.last_name}`
                      : 'Unknown Player';

                    return (
                      <TouchableOpacity
                        key={p.id}
                        style={[styles.playerChip, styles.playerChipUnassigned]}
                        onPress={() => handlePlayerToggle(p.user_id, null)}
                        disabled={submitting}
                      >
                        <Text style={styles.playerChipText}>
                          {playerName}
                          {isCurrentUser && ' (You)'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
              </View>
            </View>
          )}
        </Card>

        {/* Score Input */}
        <Card style={styles.scoreCard}>
          <Text style={styles.sectionTitle}>Match Score</Text>
          <Text style={styles.sectionSubtitle}>Enter scores for each set (best of 3)</Text>

          {sets.map((set, index) => (
            <View key={index} style={styles.setContainer}>
              <Text style={styles.setLabel}>Set {index + 1}</Text>
              <View style={styles.scoreInputContainer}>
                <View style={styles.scoreInputGroup}>
                  <Text style={styles.scoreLabel}>Team 1</Text>
                  <View style={styles.scoreInputRow}>
                    <TouchableOpacity
                      style={styles.scoreButton}
                      onPress={() => updateSetScore(index, 'team1', Math.max(0, set.team1_score - 1))}
                      disabled={submitting || set.team1_score === 0}
                    >
                      <Ionicons name="remove" size={20} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={styles.scoreValue}>{set.team1_score}</Text>
                    <TouchableOpacity
                      style={styles.scoreButton}
                      onPress={() => updateSetScore(index, 'team1', Math.min(7, set.team1_score + 1))}
                      disabled={submitting || set.team1_score === 7}
                    >
                      <Ionicons name="add" size={20} color={colors.text} />
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={styles.vsText}>VS</Text>

                <View style={styles.scoreInputGroup}>
                  <Text style={styles.scoreLabel}>Team 2</Text>
                  <View style={styles.scoreInputRow}>
                    <TouchableOpacity
                      style={styles.scoreButton}
                      onPress={() => updateSetScore(index, 'team2', Math.max(0, set.team2_score - 1))}
                      disabled={submitting || set.team2_score === 0}
                    >
                      <Ionicons name="remove" size={20} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={styles.scoreValue}>{set.team2_score}</Text>
                    <TouchableOpacity
                      style={styles.scoreButton}
                      onPress={() => updateSetScore(index, 'team2', Math.min(7, set.team2_score + 1))}
                      disabled={submitting || set.team2_score === 7}
                    >
                      <Ionicons name="add" size={20} color={colors.text} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {set.team1_score > 0 && set.team2_score > 0 && set.team1_score === set.team2_score && (
                <Text style={styles.errorText}>Sets cannot be tied</Text>
              )}
            </View>
          ))}

          {/* Add Third Set Button */}
          {sets.length < 3 && (
            <TouchableOpacity
              style={styles.addSetButton}
              onPress={() => setSets([...sets, { team1_score: 0, team2_score: 0 }])}
              disabled={submitting}
            >
              <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
              <Text style={styles.addSetButtonText}>Add Set 3</Text>
            </TouchableOpacity>
          )}

          {/* Validation Error */}
          {!isSubmissionValid && (
            <View style={styles.validationError}>
              <Ionicons name="alert-circle" size={16} color={colors.error} />
              <Text style={styles.validationErrorText}>{validateSubmission()}</Text>
            </View>
          )}
        </Card>
      </ScrollView>

      {/* Submit Button */}
      <View style={styles.footer}>
        <Button
          title={submitting ? 'Submitting...' : 'Submit Result'}
          onPress={handleSubmit}
          disabled={!isSubmissionValid || submitting || deadlinePassed}
          size="large"
          style={styles.submitButton}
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
  matchInfoCard: {
    margin: spacing.md,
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
  deadlineCard: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.warning + '15',
    borderLeftWidth: 4,
    borderLeftColor: colors.warning,
  },
  deadlineCardExpired: {
    backgroundColor: colors.error + '15',
    borderLeftColor: colors.error,
  },
  deadlineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  deadlineText: {
    ...typography.bodySmall,
    color: colors.warning,
    fontWeight: '600',
  },
  deadlineTextExpired: {
    color: colors.error,
  },
  teamCard: {
    margin: spacing.md,
    padding: spacing.md,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  sectionSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  teamsContainer: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  teamColumn: {
    flex: 1,
  },
  teamLabel: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  playerChip: {
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    marginBottom: spacing.xs,
    borderWidth: 2,
  },
  playerChipTeam1: {
    backgroundColor: colors.primary + '20',
    borderColor: colors.primary,
  },
  playerChipTeam2: {
    backgroundColor: colors.secondary + '20',
    borderColor: colors.secondary,
  },
  playerChipUnassigned: {
    backgroundColor: colors.backgroundSecondary,
    borderColor: colors.border,
  },
  playerChipCurrentUser: {
    borderWidth: 3,
  },
  playerChipText: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: '500',
  },
  youLabel: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  placeholderChip: {
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    marginBottom: spacing.xs,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.backgroundTertiary,
  },
  placeholderText: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: 'center',
  },
  unassignedSection: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  unassignedLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  unassignedPlayers: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  scoreCard: {
    margin: spacing.md,
    marginBottom: spacing.xl,
    padding: spacing.md,
  },
  setContainer: {
    marginBottom: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
  },
  setLabel: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  scoreInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  scoreInputGroup: {
    flex: 1,
    alignItems: 'center',
  },
  scoreLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  scoreInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  scoreButton: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreValue: {
    ...typography.h2,
    color: colors.text,
    minWidth: 30,
    textAlign: 'center',
  },
  vsText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  addSetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    marginTop: spacing.sm,
  },
  addSetButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.primary,
  },
  validationError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    padding: spacing.sm,
    backgroundColor: colors.error + '15',
    borderRadius: borderRadius.sm,
  },
  validationErrorText: {
    ...typography.bodySmall,
    color: colors.error,
    flex: 1,
  },
  footer: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  submitButton: {
    width: '100%',
  },
});
