import React, { useState, useEffect, useRef } from 'react';
import { AppState, AppStateStatus, Modal, View, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Button } from './Button';
import { colors, typography, spacing, borderRadius } from '../constants/theme';
import { eventsApi, getErrorMessage } from '../services/api';
import { GameEvent } from '../services/api/types';
import { useAuth } from '../contexts/AuthContext';

export const SubmitScoreModal: React.FC = () => {
  const navigation = useNavigation();
  const { user, isAuthenticated } = useAuth();
  const [eventRequiringScore, setEventRequiringScore] = useState<GameEvent | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deadlinePassed, setDeadlinePassed] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const appState = useRef(AppState.currentState);
  const checkIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const checkForScoreRequirement = async () => {
    if (!isAuthenticated || !user) {
      setEventRequiringScore(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const event = await eventsApi.getEventRequiringScore();
      setEventRequiringScore(event || null);

      if (event) {
        const deadline = (event as any).submission_deadline;
        if (deadline) {
          const deadlineDate = new Date(deadline);
          const now = new Date();
          const remaining = deadlineDate.getTime() - now.getTime();
          setDeadlinePassed(remaining <= 0);
          setTimeRemaining(Math.max(0, remaining));
        } else {
          setDeadlinePassed((event as any).deadline_passed || false);
        }
      }
    } catch (err: any) {
      // Silently handle errors - don't block app if API fails
      console.error('Error checking for score requirement:', err);
      setEventRequiringScore(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Check on mount
    checkForScoreRequirement();

    // Set up AppState listener
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        // App has come to the foreground
        checkForScoreRequirement();
      }

      appState.current = nextAppState;
    });

    // Poll every minute to check for new matches that ended
    checkIntervalRef.current = setInterval(() => {
      if (AppState.currentState === 'active') {
        checkForScoreRequirement();
      }
    }, 60000); // Check every minute

    return () => {
      subscription.remove();
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
      }
    };
  }, [isAuthenticated, user]);

  // Update countdown timer
  useEffect(() => {
    if (!eventRequiringScore || !timeRemaining || deadlinePassed) {
      return;
    }

    const interval = setInterval(() => {
      const deadline = (eventRequiringScore as any).submission_deadline;
      if (deadline) {
        const deadlineDate = new Date(deadline);
        const now = new Date();
        const remaining = deadlineDate.getTime() - now.getTime();

        if (remaining <= 0) {
          setDeadlinePassed(true);
          setTimeRemaining(0);
          clearInterval(interval);
        } else {
          setTimeRemaining(remaining);
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [eventRequiringScore, deadlinePassed]);

  const formatTimeRemaining = (ms: number): string => {
    const hours = Math.floor(ms / (1000 * 60 * 60));
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((ms % (1000 * 60)) / 1000);
    return `${hours}h ${minutes}m ${seconds}s`;
  };

  const handleNavigateToSubmit = () => {
    if (eventRequiringScore && !deadlinePassed) {
      navigation.navigate('SubmitResult', { eventId: eventRequiringScore.id });
      setEventRequiringScore(null); // Clear so modal doesn't reappear immediately
    }
  };

  const handleDismissDeadlinePassed = () => {
    // Allow dismissing if deadline passed (still blocking but user can acknowledge)
    setEventRequiringScore(null);
  };

  // Only show modal if there's an event requiring score and user is authenticated
  const shouldShowModal = isAuthenticated && eventRequiringScore !== null;

  if (!shouldShowModal) {
    return null;
  }

  const slot = (eventRequiringScore as any)?.bookings?.court_slots || eventRequiringScore?.slot;
  const club = eventRequiringScore?.club || (eventRequiringScore as any)?.clubs;
  const court = eventRequiringScore?.court || (eventRequiringScore as any)?.courts;

  return (
    <Modal
      visible={true}
      animationType="fade"
      transparent={false}
      onRequestClose={() => {
        // Prevent closing on Android back button if deadline hasn't passed
        if (!deadlinePassed) {
          return;
        }
        handleDismissDeadlinePassed();
      }}
    >
      <View style={styles.container}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Checking for matches...</Text>
          </View>
        ) : deadlinePassed ? (
          <View style={styles.content}>
            <View style={styles.iconContainer}>
              <Ionicons name="alert-circle" size={64} color={colors.error} />
            </View>
            <Text style={styles.title}>Submission Deadline Passed</Text>
            <Text style={styles.message}>
              The 24-hour window to submit the match result has expired. This match has been marked as FRIENDLY and will not affect rankings.
            </Text>
            {eventRequiringScore && (
              <View style={styles.matchInfo}>
                <Text style={styles.matchInfoText}>
                  {slot?.start_at
                    ? new Date(slot.start_at).toLocaleDateString()
                    : 'N/A'}
                  {' • '}
                  {club?.name || 'Unknown Club'}
                </Text>
              </View>
            )}
            <Button
              title="Acknowledge"
              onPress={handleDismissDeadlinePassed}
              size="large"
              style={styles.button}
            />
          </View>
        ) : (
          <View style={styles.content}>
            <View style={styles.iconContainer}>
              <Ionicons name="trophy" size={64} color={colors.warning} />
            </View>
            <Text style={styles.title}>Submit Match Result</Text>
            <Text style={styles.message}>
              Your recent match has ended. Please submit the match result within 24 hours.
            </Text>

            {eventRequiringScore && (
              <View style={styles.matchInfo}>
                <View style={styles.matchInfoRow}>
                  <Ionicons name="calendar" size={20} color={colors.textSecondary} />
                  <Text style={styles.matchInfoText}>
                    {slot?.start_at
                      ? new Date(slot.start_at).toLocaleDateString()
                      : 'N/A'}
                  </Text>
                </View>
                <View style={styles.matchInfoRow}>
                  <Ionicons name="location" size={20} color={colors.textSecondary} />
                  <Text style={styles.matchInfoText}>
                    {club?.name || 'Unknown Club'} - {court?.name || 'Unknown Court'}
                  </Text>
                </View>
              </View>
            )}

            {timeRemaining !== null && timeRemaining > 0 && (
              <View style={styles.timerContainer}>
                <Ionicons name="time" size={20} color={colors.warning} />
                <Text style={styles.timerText}>
                  Time remaining: {formatTimeRemaining(timeRemaining)}
                </Text>
              </View>
            )}

            <Button
              title="Submit Score Now"
              onPress={handleNavigateToSubmit}
              size="large"
              style={styles.button}
            />

            <Text style={styles.note}>
              You won't be able to use the app until you submit the match result.
            </Text>
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  loadingContainer: {
    alignItems: 'center',
    gap: spacing.md,
  },
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  content: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
  },
  iconContainer: {
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.h2,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  message: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
    lineHeight: 24,
  },
  matchInfo: {
    width: '100%',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  matchInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  matchInfoText: {
    ...typography.bodySmall,
    color: colors.text,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.warning + '15',
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
    borderLeftWidth: 4,
    borderLeftColor: colors.warning,
  },
  timerText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.warning,
  },
  button: {
    width: '100%',
    marginBottom: spacing.md,
  },
  note: {
    ...typography.bodySmall,
    color: colors.textTertiary,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});
