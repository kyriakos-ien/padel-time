import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Avatar, SkillBadge, PaymentCheckout } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { eventsApi } from '../../services/api/events';
import { bookingsApi } from '../../services/api/bookings';
import { GameEvent, Booking, ParticipantTeam } from '../../services/api/types';
import { useAuth } from '../../contexts/AuthContext';

interface MatchDetailScreenProps {
  navigation: any;
  route: any;
}

// Helper functions
const formatMatchDate = (dateString: string): string => {
  const date = new Date(dateString);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (date.toDateString() === today.toDateString()) {
    return 'Today';
  } else if (date.toDateString() === tomorrow.toDateString()) {
    return 'Tomorrow';
  } else {
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }
};

const formatMatchTime = (dateString: string): string => {
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
};

const calculateDuration = (startAt: string, endAt: string): string => {
  const start = new Date(startAt);
  const end = new Date(endAt);
  const diffMs = end.getTime() - start.getTime();
  const diffMins = Math.round(diffMs / (1000 * 60));
  const hours = Math.floor(diffMins / 60);
  const mins = diffMins % 60;

  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours} hour${hours > 1 ? 's' : ''}`;
  return `${hours}h ${mins}min`;
};

const levelToSkillBadge = (level: number): 'beginner' | 'intermediate' | 'advanced' | 'professional' => {
  if (level <= 3) return 'beginner';
  if (level <= 5) return 'intermediate';
  if (level <= 8) return 'advanced';
  return 'professional';
};

export const MatchDetailScreen: React.FC<MatchDetailScreenProps> = ({
  navigation,
  route,
}) => {
  const { user } = useAuth();
  const { matchId, bookingId } = route.params || {};

  // State
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [event, setEvent] = useState<GameEvent | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);

  // Join flow state
  const [isJoining, setIsJoining] = useState(false);
  const [showTeamSelection, setShowTeamSelection] = useState(false);
  const [showPaymentCheckout, setShowPaymentCheckout] = useState(false);
  const [paymentClientSecret, setPaymentClientSecret] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState(0);

  const isEvent = !!matchId;

  // Fetch data
  const fetchData = useCallback(async () => {
    try {
      setError(null);

      if (matchId) {
        const eventData = await eventsApi.getEvent(matchId);
        setEvent(eventData);
      } else if (bookingId) {
        const bookingData = await bookingsApi.getBooking(bookingId);
        setBooking(bookingData);
      } else {
        setError('No match or booking ID provided');
      }
    } catch (err: any) {
      console.error('Failed to fetch match details:', err);
      setError(err.response?.data?.error?.message || 'Failed to load match details');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [matchId, bookingId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, [fetchData]);

  // Check if current user is already a participant
  const isParticipant = event?.participants?.some(p => p.user_id === user?.id) || false;
  const isCreator = event?.creator_user_id === user?.id || booking?.user_id === user?.id;
  const canJoin = event && event.status === 'OPEN' && !isParticipant;

  // Get participants by team
  const team1Participants = event?.participants?.filter(p => p.team === 'TEAM1') || [];
  const team2Participants = event?.participants?.filter(p => p.team === 'TEAM2') || [];

  // Handle join match
  const handleJoinMatch = () => {
    if (!event) return;
    setShowTeamSelection(true);
  };

  const handleTeamSelect = async (team: ParticipantTeam) => {
    if (!event) return;

    setIsJoining(true);
    setShowTeamSelection(false);

    try {
      const result = await eventsApi.joinEvent(event.id, team);

      if (result.success && result.payment.client_secret) {
        // Calculate payment amount (1/4 of total price)
        const pricePerPlayer = event.slot?.price_total ? Math.ceil(event.slot.price_total / 4) : 0;
        setPaymentAmount(pricePerPlayer);
        setPaymentClientSecret(result.payment.client_secret);
        setShowPaymentCheckout(true);
      }
    } catch (err: any) {
      Alert.alert(
        'Unable to Join',
        err.response?.data?.error?.message || 'Failed to join match. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsJoining(false);
    }
  };

  const handlePaymentSuccess = async () => {
    setShowPaymentCheckout(false);
    Alert.alert(
      'Success!',
      'You have joined the match.',
      [{ text: 'OK', onPress: () => fetchData() }]
    );
  };

  const handlePaymentError = (errorMsg: string) => {
    setShowPaymentCheckout(false);
    Alert.alert('Payment Failed', errorMsg);
  };

  const handlePaymentCancel = () => {
    setShowPaymentCheckout(false);
  };

  // Handle cancel participation
  const handleCancelParticipation = () => {
    if (!event) return;

    Alert.alert(
      'Cancel Participation',
      'Are you sure you want to leave this match? Refund depends on cancellation timing.',
      [
        { text: 'No, Stay', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await eventsApi.cancelParticipation(event.id);
              if (result.success) {
                Alert.alert(
                  'Cancelled',
                  result.refund_amount
                    ? `You will be refunded €${(result.refund_amount / 100).toFixed(2)}`
                    : 'Your participation has been cancelled.',
                  [{ text: 'OK', onPress: () => navigation.goBack() }]
                );
              }
            } catch (err: any) {
              Alert.alert('Error', err.response?.data?.error?.message || 'Failed to cancel');
            }
          },
        },
      ]
    );
  };

  // Handle creator cancel
  const handleCreatorCancel = () => {
    if (!event) return;

    Alert.alert(
      'Cancel Match',
      'Are you sure you want to cancel this match? All participants will be refunded.',
      [
        { text: 'No, Keep Match', style: 'cancel' },
        {
          text: 'Yes, Cancel Match',
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await eventsApi.creatorCancel(event.id);
              if (result.success) {
                Alert.alert(
                  'Match Cancelled',
                  result.new_creator_id
                    ? 'The match has been transferred to another player.'
                    : 'The match has been cancelled.',
                  [{ text: 'OK', onPress: () => navigation.goBack() }]
                );
              }
            } catch (err: any) {
              Alert.alert('Error', err.response?.data?.error?.message || 'Failed to cancel');
            }
          },
        },
      ]
    );
  };

  // Loading state
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Match Details</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading match details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Error state
  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Match Details</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
          <Button title="Retry" onPress={fetchData} style={styles.retryButton} />
        </View>
      </SafeAreaView>
    );
  }

  // Get display data
  const clubName = event?.club?.name || booking?.club?.name || 'Club';
  const courtName = event?.court?.name || booking?.court?.name || 'Court';
  const clubAddress = `${event?.club?.address || booking?.club?.address || ''}, ${event?.club?.city || booking?.club?.city || ''}`;
  const startAt = event?.slot?.start_at || booking?.start_at || '';
  const endAt = event?.slot?.end_at || booking?.end_at || '';
  const priceTotal = event?.slot?.price_total || booking?.price_total || 0;
  const pricePerPlayer = isEvent ? Math.ceil(priceTotal / 4) : priceTotal;
  const creator = event?.creator || event?.participants?.find(p => p.user_id === event?.creator_user_id)?.user;
  const matchType = event?.match_type === 'COMPETITIVE' ? 'Competitive' : 'Friendly';
  const genderRule = event?.gender_rule === 'MIXED' ? 'Mixed' : 'Same Gender';

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Match Details</Text>
        <TouchableOpacity style={styles.shareButton}>
          <Ionicons name="share-outline" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {/* Match Info Card */}
        <View style={styles.matchCard}>
          <View style={styles.matchHeader}>
            <View style={styles.dateTimeContainer}>
              <View style={styles.dateBox}>
                <Text style={styles.dateDay}>{formatMatchDate(startAt)}</Text>
                <Text style={styles.dateTime}>{formatMatchTime(startAt)}</Text>
              </View>
            </View>
            <View style={styles.matchInfo}>
              <Text style={styles.courtName}>{clubName}</Text>
              <Text style={styles.courtSubtitle}>{courtName}</Text>
              <View style={styles.locationRow}>
                <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                <Text style={styles.courtAddress} numberOfLines={1}>{clubAddress}</Text>
              </View>
              <View style={styles.durationRow}>
                <Ionicons name="time-outline" size={14} color={colors.textSecondary} />
                <Text style={styles.durationText}>{calculateDuration(startAt, endAt)}</Text>
              </View>
            </View>
          </View>

          {isEvent && event && (
            <View style={styles.tagsRow}>
              <SkillBadge level={levelToSkillBadge(event.required_level)} />
              <View style={styles.matchTypeTag}>
                <Text style={styles.matchTypeText}>{matchType}</Text>
              </View>
              <View style={styles.genderTag}>
                <Text style={styles.genderTagText}>{genderRule}</Text>
              </View>
            </View>
          )}

          {!isEvent && (
            <View style={styles.privateTagContainer}>
              <Text style={styles.privateTagText}>Private Booking</Text>
            </View>
          )}
        </View>

        {/* Organizer Section (for events) */}
        {isEvent && creator && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Organizer</Text>
            <View style={styles.organizerCard}>
              <Avatar name={`${creator.first_name} ${creator.last_name}`} size="medium" />
              <View style={styles.organizerInfo}>
                <Text style={styles.organizerName}>
                  {creator.id === user?.id ? 'You' : `${creator.first_name} ${creator.last_name}`}
                </Text>
                <SkillBadge level={levelToSkillBadge(creator.level)} />
              </View>
              {creator.id === user?.id && (
                <View style={styles.hostBadge}>
                  <Text style={styles.hostBadgeText}>Host</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Players Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {isEvent
              ? `Players (${event?.slots_filled || 0}/${event?.slots_total || 4})`
              : 'Your Booking'
            }
          </Text>

          {isEvent && event ? (
            <View style={styles.teamsContainer}>
              {/* Team 1 */}
              <View style={styles.teamColumn}>
                <Text style={styles.teamLabel}>Team 1</Text>
                <View style={styles.teamPlayers}>
                  {team1Participants.map((participant) => (
                    <View key={participant.id} style={styles.playerItem}>
                      <Avatar
                        name={participant.user_id === user?.id ? 'You' : (participant.user?.first_name || 'Player')}
                        size="medium"
                      />
                      <Text style={styles.playerName}>
                        {participant.user_id === user?.id ? 'You' : (participant.user?.first_name || 'Player')}
                      </Text>
                      {participant.user_id === event.creator_user_id && (
                        <View style={styles.organizerBadge}>
                          <Text style={styles.organizerBadgeText}>Host</Text>
                        </View>
                      )}
                    </View>
                  ))}
                  {/* Empty slots for Team 1 */}
                  {[...Array(Math.max(0, 2 - team1Participants.length))].map((_, i) => (
                    <View key={`empty-t1-${i}`} style={styles.playerItem}>
                      <View style={styles.emptyAvatar}>
                        <Ionicons name="person-add" size={20} color={colors.textTertiary} />
                      </View>
                      <Text style={styles.emptyPlayerText}>Open spot</Text>
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.vsContainer}>
                <Text style={styles.vsText}>VS</Text>
              </View>

              {/* Team 2 */}
              <View style={styles.teamColumn}>
                <Text style={styles.teamLabel}>Team 2</Text>
                <View style={styles.teamPlayers}>
                  {team2Participants.map((participant) => (
                    <View key={participant.id} style={styles.playerItem}>
                      <Avatar
                        name={participant.user_id === user?.id ? 'You' : (participant.user?.first_name || 'Player')}
                        size="medium"
                      />
                      <Text style={styles.playerName}>
                        {participant.user_id === user?.id ? 'You' : (participant.user?.first_name || 'Player')}
                      </Text>
                      {participant.user_id === event.creator_user_id && (
                        <View style={styles.organizerBadge}>
                          <Text style={styles.organizerBadgeText}>Host</Text>
                        </View>
                      )}
                    </View>
                  ))}
                  {/* Empty slots for Team 2 */}
                  {[...Array(Math.max(0, 2 - team2Participants.length))].map((_, i) => (
                    <View key={`empty-t2-${i}`} style={styles.playerItem}>
                      <View style={styles.emptyAvatar}>
                        <Ionicons name="person-add" size={20} color={colors.textTertiary} />
                      </View>
                      <Text style={styles.emptyPlayerText}>Open spot</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.privateBookingInfo}>
              <View style={styles.playerItem}>
                <Avatar name={user?.first_name || 'You'} size="medium" />
                <Text style={styles.playerName}>You</Text>
              </View>
              <Text style={styles.privateBookingNote}>
                This is your private court booking. Invite friends to play with you!
              </Text>
            </View>
          )}
        </View>

        {/* Location Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Location</Text>
          <TouchableOpacity style={styles.mapPreview}>
            <Ionicons name="map" size={32} color={colors.textTertiary} />
            <Text style={styles.mapPreviewText}>View on map</Text>
          </TouchableOpacity>
        </View>

        {/* Cancel Options for participants */}
        {isEvent && isParticipant && !isCreator && (
          <View style={styles.section}>
            <TouchableOpacity style={styles.cancelLink} onPress={handleCancelParticipation}>
              <Ionicons name="exit-outline" size={20} color={colors.error} />
              <Text style={styles.cancelLinkText}>Leave this match</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Cancel Options for creator */}
        {isEvent && isCreator && (
          <View style={styles.section}>
            <TouchableOpacity style={styles.cancelLink} onPress={handleCreatorCancel}>
              <Ionicons name="close-circle-outline" size={20} color={colors.error} />
              <Text style={styles.cancelLinkText}>Cancel this match</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>

      {/* Bottom Action */}
      {canJoin && (
        <View style={styles.bottomAction}>
          <View style={styles.priceInfo}>
            <Text style={styles.priceAmount}>{Math.ceil(pricePerPlayer / 100)}€</Text>
            <Text style={styles.priceLabel}>/player</Text>
          </View>
          <Button
            title={isJoining ? 'Joining...' : 'Join Match'}
            onPress={handleJoinMatch}
            style={styles.joinButton}
            disabled={isJoining}
          />
        </View>
      )}

      {/* Already joined indicator */}
      {isEvent && isParticipant && (
        <View style={styles.bottomAction}>
          <View style={styles.joinedIndicator}>
            <Ionicons name="checkmark-circle" size={24} color={colors.secondary} />
            <Text style={styles.joinedText}>You're in this match</Text>
          </View>
        </View>
      )}

      {/* Team Selection Modal */}
      {showTeamSelection && (
        <View style={styles.modalOverlay}>
          <View style={styles.teamSelectionModal}>
            <Text style={styles.teamSelectionTitle}>Choose Your Team</Text>
            <Text style={styles.teamSelectionSubtitle}>
              Select which team you'd like to join
            </Text>

            <View style={styles.teamOptions}>
              <TouchableOpacity
                style={[
                  styles.teamOption,
                  team1Participants.length >= 2 && styles.teamOptionDisabled,
                ]}
                onPress={() => handleTeamSelect('TEAM1')}
                disabled={team1Participants.length >= 2}
              >
                <Text style={styles.teamOptionTitle}>Team 1</Text>
                <Text style={styles.teamOptionSpots}>
                  {2 - team1Participants.length} spot{2 - team1Participants.length !== 1 ? 's' : ''} left
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.teamOption,
                  team2Participants.length >= 2 && styles.teamOptionDisabled,
                ]}
                onPress={() => handleTeamSelect('TEAM2')}
                disabled={team2Participants.length >= 2}
              >
                <Text style={styles.teamOptionTitle}>Team 2</Text>
                <Text style={styles.teamOptionSpots}>
                  {2 - team2Participants.length} spot{2 - team2Participants.length !== 1 ? 's' : ''} left
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.cancelTeamButton}
              onPress={() => setShowTeamSelection(false)}
            >
              <Text style={styles.cancelTeamButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Payment Checkout */}
      {paymentClientSecret && (
        <PaymentCheckout
          visible={showPaymentCheckout}
          clientSecret={paymentClientSecret}
          amount={paymentAmount}
          currency="eur"
          onSuccess={handlePaymentSuccess}
          onError={handlePaymentError}
          onCancel={handlePaymentCancel}
        />
      )}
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
  placeholder: {
    width: 40,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  errorText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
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
  },
  courtSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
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
    flex: 1,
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
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  matchTypeTag: {
    backgroundColor: colors.backgroundTertiary,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  matchTypeText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  genderTag: {
    backgroundColor: colors.backgroundTertiary,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  genderTagText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  privateTagContainer: {
    backgroundColor: colors.backgroundTertiary,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    alignSelf: 'flex-start',
  },
  privateTagText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '500',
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
    gap: spacing.xs,
  },
  organizerName: {
    ...typography.body,
    fontWeight: '500',
    color: colors.text,
  },
  hostBadge: {
    backgroundColor: colors.primary + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  hostBadgeText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  teamsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  teamColumn: {
    flex: 1,
  },
  teamLabel: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  teamPlayers: {
    gap: spacing.sm,
    alignItems: 'center',
  },
  vsContainer: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xl,
  },
  vsText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textTertiary,
  },
  playerItem: {
    alignItems: 'center',
    width: 80,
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
  privateBookingInfo: {
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
  },
  privateBookingNote: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.md,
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
  cancelLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  cancelLinkText: {
    ...typography.body,
    color: colors.error,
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
  joinedIndicator: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  joinedText: {
    ...typography.body,
    color: colors.secondary,
    fontWeight: '600',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamSelectionModal: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    margin: spacing.lg,
    width: '85%',
    maxWidth: 400,
  },
  teamSelectionTitle: {
    ...typography.h3,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  teamSelectionSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  teamOptions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  teamOption: {
    flex: 1,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.border,
  },
  teamOptionDisabled: {
    opacity: 0.5,
  },
  teamOptionTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  teamOptionSpots: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  cancelTeamButton: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  cancelTeamButtonText: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
