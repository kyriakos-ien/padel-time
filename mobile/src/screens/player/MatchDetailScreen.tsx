import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import { Button, Avatar, SkillBadge, PaymentCheckout, BookingSuccessModal } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { eventsApi } from '../../services/api/events';
import { bookingsApi } from '../../services/api/bookings';
import { GameEvent, Booking, BookingStatus, ParticipantTeam } from '../../services/api/types';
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
  const [showPaymentConfirmation, setShowPaymentConfirmation] = useState(false);
  const [showPaymentCheckout, setShowPaymentCheckout] = useState(false);
  const [paymentClientSecret, setPaymentClientSecret] = useState<string | null>(null);
  const [paymentIntentId, setPaymentIntentId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [selectedTeam, setSelectedTeam] = useState<ParticipantTeam | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  // Ref to prevent duplicate join requests (state updates are async, refs are immediate)
  const isJoinInFlight = useRef(false);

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

  // Validate payment amount before processing (amount in cents)
  const validatePaymentAmount = (amountCents: number): { valid: boolean; error?: string } => {
    if (typeof amountCents !== 'number' || isNaN(amountCents)) {
      return { valid: false, error: 'Invalid payment amount. Please try again.' };
    }
    if (amountCents <= 0) {
      return { valid: false, error: 'Payment amount must be greater than zero.' };
    }
    // Max €250 per player share (€1000 total court / 4 players)
    if (amountCents > 25000) {
      return { valid: false, error: 'Payment amount exceeds maximum allowed. Please contact support.' };
    }
    if (!Number.isFinite(amountCents)) {
      return { valid: false, error: 'Invalid payment amount. Please try again.' };
    }
    return { valid: true };
  };

  // Handle join match
  const handleJoinMatch = () => {
    if (!event) return;
    setShowTeamSelection(true);
  };

  // When user clicks on an empty spot, show payment confirmation first
  const handleTeamSelect = (team: ParticipantTeam) => {
    if (!event) return;

    // Calculate payment amount (1/4 of total price)
    const bookingData = (event as any)?.bookings;
    const totalPrice = event.slot?.price_total || bookingData?.price_total || 0;
    const playerPrice = Math.ceil(totalPrice / 4);

    // Validate the calculated amount
    const validation = validatePaymentAmount(playerPrice);
    if (!validation.valid) {
      Alert.alert('Payment Error', validation.error || 'Invalid payment amount for this match.');
      return;
    }

    setSelectedTeam(team);
    setPaymentAmount(playerPrice);
    setShowPaymentConfirmation(true);
  };

  // Proceed to actual payment after confirmation
  const handleConfirmPayment = async () => {
    if (!event || !selectedTeam) return;

    // Double-check payment amount is still valid
    const validation = validatePaymentAmount(paymentAmount);
    if (!validation.valid) {
      Alert.alert('Payment Error', validation.error || 'Invalid payment amount.');
      setShowPaymentConfirmation(false);
      return;
    }

    // Prevent duplicate requests using ref (immediate check)
    if (isJoinInFlight.current) {
      console.log('Join request already in flight, ignoring duplicate');
      return;
    }

    isJoinInFlight.current = true;
    setIsJoining(true);
    setShowPaymentConfirmation(false);

    try {
      const result = await eventsApi.joinEvent(event.id, selectedTeam);

      if (result.success && result.payment.client_secret) {
        setPaymentClientSecret(result.payment.client_secret);
        setPaymentIntentId(result.payment.payment_intent_id);
        setShowPaymentCheckout(true);
      }
    } catch (err: any) {
      Alert.alert(
        'Unable to Join',
        err.response?.data?.error?.message || 'Failed to join match. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      isJoinInFlight.current = false;
      setIsJoining(false);
    }
  };

  const handleCancelPaymentConfirmation = () => {
    setShowPaymentConfirmation(false);
    setSelectedTeam(null);
  };

  const handlePaymentSuccess = async (stripePaymentIntentId: string) => {
    setShowPaymentCheckout(false);

    // Confirm payment with backend to update event counters
    // Use the payment_intent_id we stored, or fall back to Stripe's
    const intentIdToUse = paymentIntentId || stripePaymentIntentId;
    if (event && intentIdToUse) {
      try {
        await eventsApi.confirmPayment(event.id, intentIdToUse);
      } catch (err) {
        console.error('Failed to confirm payment with backend:', err);
        // Still show success - webhook will handle it eventually
      }
    }

    setShowSuccessModal(true);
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

  const headerTitle = isEvent ? 'Match Details' : 'Booking Details';

  // Handle cancel booking (private bookings)
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelBooking = () => {
    if (!booking) return;

    const startTime = new Date(booking.start_at);
    const now = new Date();
    const hoursUntilStart = (startTime.getTime() - now.getTime()) / (1000 * 60 * 60);
    const refundEligible = hoursUntilStart >= 24;

    Alert.alert(
      'Cancel Booking',
      refundEligible
        ? 'You will receive a full refund since the booking is more than 24 hours away.'
        : 'No refund will be issued since the booking is less than 24 hours away. Are you sure?',
      [
        { text: 'Keep Booking', style: 'cancel' },
        {
          text: 'Cancel Booking',
          style: 'destructive',
          onPress: async () => {
            setIsCancelling(true);
            try {
              const result = await bookingsApi.cancelBooking(booking.id);
              if (result.success) {
                Alert.alert(
                  'Booking Cancelled',
                  result.refund_amount
                    ? `You will be refunded €${(result.refund_amount / 100).toFixed(2)}`
                    : 'Your booking has been cancelled.',
                  [{ text: 'OK', onPress: () => navigation.goBack() }]
                );
              }
            } catch (err: any) {
              Alert.alert('Error', err.response?.data?.error?.message || 'Failed to cancel booking');
            } finally {
              setIsCancelling(false);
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
          <Text style={styles.headerTitle}>{headerTitle}</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading details...</Text>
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
          <Text style={styles.headerTitle}>{headerTitle}</Text>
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

  // Get display data - handle both 'club'/'court' and 'clubs'/'courts' (Supabase relation aliasing)
  const club = (event as any)?.clubs || event?.club || (booking as any)?.clubs || booking?.club;
  const court = (event as any)?.courts || event?.court || (booking as any)?.courts || booking?.court;
  const clubName = club?.name || 'Club';
  const courtName = court?.name || 'Court';
  const clubAddress = `${club?.address || ''}, ${club?.city || ''}`.replace(/^, |, $/g, '');
  const startAt = event?.slot?.start_at || booking?.start_at || '';
  const endAt = event?.slot?.end_at || booking?.end_at || '';
  // Get price from slot or booking - handle both nested and direct structures
  const bookingData = (event as any)?.bookings || booking;
  const priceTotal = event?.slot?.price_total || bookingData?.price_total || 0;
  const pricePerPlayer = isEvent ? Math.ceil(priceTotal / 4) : priceTotal;
  const creator = event?.creator || event?.participants?.find(p => p.user_id === event?.creator_user_id)?.user;
  const matchType = event?.match_type === 'COMPETITIVE' ? 'Competitive' : 'Friendly';
  const genderRule = event?.gender_rule === 'MIXED' ? 'Mixed' : 'Same Gender';

  // Booking status helpers
  const bookingStatus = booking?.status;
  const canCancelBooking = bookingStatus === 'CONFIRMED' || bookingStatus === 'PENDING_PAYMENT';
  const isBookingTerminal = bookingStatus === 'CANCELLED' || bookingStatus === 'REFUNDED' || bookingStatus === 'EXPIRED';

  const getStatusColor = (status?: BookingStatus) => {
    switch (status) {
      case 'CONFIRMED': return colors.secondary;
      case 'PENDING_PAYMENT': return colors.warning || '#F59E0B';
      case 'CANCELLED': return colors.error;
      case 'REFUNDED': return colors.error;
      case 'EXPIRED': return colors.textTertiary;
      default: return colors.textSecondary;
    }
  };

  const getStatusLabel = (status?: BookingStatus) => {
    switch (status) {
      case 'CONFIRMED': return 'Confirmed';
      case 'PENDING_PAYMENT': return 'Pending Payment';
      case 'CANCELLED': return 'Cancelled';
      case 'REFUNDED': return 'Refunded';
      case 'EXPIRED': return 'Expired';
      default: return status || '';
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{headerTitle}</Text>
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
              <Text style={styles.courtName} numberOfLines={1}>{clubName}</Text>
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
            <View style={styles.tagsRow}>
              <View style={styles.privateTagContainer}>
                <Text style={styles.privateTagText}>Private Booking</Text>
              </View>
              {bookingStatus && (
                <View style={[styles.statusTag, { backgroundColor: getStatusColor(bookingStatus) + '20' }]}>
                  <Text style={[styles.statusTagText, { color: getStatusColor(bookingStatus) }]}>
                    {getStatusLabel(bookingStatus)}
                  </Text>
                </View>
              )}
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
            <View style={styles.playersRow}>
              {/* Team 1 - Player 1 */}
              {team1Participants[0] ? (
                <View style={styles.playerSlot}>
                  <Avatar
                    name={team1Participants[0].user_id === user?.id ? 'You' : (team1Participants[0].user?.first_name || 'Player')}
                    size="medium"
                  />
                  <Text style={styles.playerSlotName} numberOfLines={1}>
                    {team1Participants[0].user_id === user?.id ? 'You' : (team1Participants[0].user?.first_name || 'Player')}
                  </Text>
                  {team1Participants[0].user_id === event.creator_user_id && (
                    <View style={styles.hostBadgeSmall}>
                      <Text style={styles.hostBadgeSmallText}>Host</Text>
                    </View>
                  )}
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.playerSlot, styles.emptySlot, canJoin && styles.emptySlotJoinable]}
                  onPress={canJoin ? () => handleTeamSelect('TEAM1') : undefined}
                  disabled={!canJoin}
                >
                  <View style={[styles.emptyAvatarSmall, canJoin && styles.emptyAvatarJoinable]}>
                    <Ionicons name="add" size={24} color={canJoin ? colors.primary : colors.textTertiary} />
                  </View>
                  <Text style={[styles.emptySlotText, canJoin && styles.emptySlotTextJoinable]}>
                    {canJoin ? 'Join' : 'Open'}
                  </Text>
                </TouchableOpacity>
              )}

              {/* Team 1 - Player 2 */}
              {team1Participants[1] ? (
                <View style={styles.playerSlot}>
                  <Avatar
                    name={team1Participants[1].user_id === user?.id ? 'You' : (team1Participants[1].user?.first_name || 'Player')}
                    size="medium"
                  />
                  <Text style={styles.playerSlotName} numberOfLines={1}>
                    {team1Participants[1].user_id === user?.id ? 'You' : (team1Participants[1].user?.first_name || 'Player')}
                  </Text>
                  {team1Participants[1].user_id === event.creator_user_id && (
                    <View style={styles.hostBadgeSmall}>
                      <Text style={styles.hostBadgeSmallText}>Host</Text>
                    </View>
                  )}
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.playerSlot, styles.emptySlot, canJoin && styles.emptySlotJoinable]}
                  onPress={canJoin ? () => handleTeamSelect('TEAM1') : undefined}
                  disabled={!canJoin}
                >
                  <View style={[styles.emptyAvatarSmall, canJoin && styles.emptyAvatarJoinable]}>
                    <Ionicons name="add" size={24} color={canJoin ? colors.primary : colors.textTertiary} />
                  </View>
                  <Text style={[styles.emptySlotText, canJoin && styles.emptySlotTextJoinable]}>
                    {canJoin ? 'Join' : 'Open'}
                  </Text>
                </TouchableOpacity>
              )}

              {/* VS Divider */}
              <View style={styles.vsDivider}>
                <Text style={styles.vsTextSmall}>VS</Text>
              </View>

              {/* Team 2 - Player 1 */}
              {team2Participants[0] ? (
                <View style={styles.playerSlot}>
                  <Avatar
                    name={team2Participants[0].user_id === user?.id ? 'You' : (team2Participants[0].user?.first_name || 'Player')}
                    size="medium"
                  />
                  <Text style={styles.playerSlotName} numberOfLines={1}>
                    {team2Participants[0].user_id === user?.id ? 'You' : (team2Participants[0].user?.first_name || 'Player')}
                  </Text>
                  {team2Participants[0].user_id === event.creator_user_id && (
                    <View style={styles.hostBadgeSmall}>
                      <Text style={styles.hostBadgeSmallText}>Host</Text>
                    </View>
                  )}
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.playerSlot, styles.emptySlot, canJoin && styles.emptySlotJoinable]}
                  onPress={canJoin ? () => handleTeamSelect('TEAM2') : undefined}
                  disabled={!canJoin}
                >
                  <View style={[styles.emptyAvatarSmall, canJoin && styles.emptyAvatarJoinable]}>
                    <Ionicons name="add" size={24} color={canJoin ? colors.primary : colors.textTertiary} />
                  </View>
                  <Text style={[styles.emptySlotText, canJoin && styles.emptySlotTextJoinable]}>
                    {canJoin ? 'Join' : 'Open'}
                  </Text>
                </TouchableOpacity>
              )}

              {/* Team 2 - Player 2 */}
              {team2Participants[1] ? (
                <View style={styles.playerSlot}>
                  <Avatar
                    name={team2Participants[1].user_id === user?.id ? 'You' : (team2Participants[1].user?.first_name || 'Player')}
                    size="medium"
                  />
                  <Text style={styles.playerSlotName} numberOfLines={1}>
                    {team2Participants[1].user_id === user?.id ? 'You' : (team2Participants[1].user?.first_name || 'Player')}
                  </Text>
                  {team2Participants[1].user_id === event.creator_user_id && (
                    <View style={styles.hostBadgeSmall}>
                      <Text style={styles.hostBadgeSmallText}>Host</Text>
                    </View>
                  )}
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.playerSlot, styles.emptySlot, canJoin && styles.emptySlotJoinable]}
                  onPress={canJoin ? () => handleTeamSelect('TEAM2') : undefined}
                  disabled={!canJoin}
                >
                  <View style={[styles.emptyAvatarSmall, canJoin && styles.emptyAvatarJoinable]}>
                    <Ionicons name="add" size={24} color={canJoin ? colors.primary : colors.textTertiary} />
                  </View>
                  <Text style={[styles.emptySlotText, canJoin && styles.emptySlotTextJoinable]}>
                    {canJoin ? 'Join' : 'Open'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View style={styles.privateBookingInfo}>
              <View style={styles.playerSlot}>
                <Avatar name={user?.first_name || 'You'} size="medium" />
                <Text style={styles.playerSlotName}>You</Text>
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

        {/* Cancel option for private bookings */}
        {!isEvent && booking && canCancelBooking && (
          <View style={styles.section}>
            <TouchableOpacity style={styles.cancelLink} onPress={handleCancelBooking} disabled={isCancelling}>
              <Ionicons name="close-circle-outline" size={20} color={colors.error} />
              <Text style={styles.cancelLinkText}>
                {isCancelling ? 'Cancelling...' : 'Cancel this booking'}
              </Text>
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

      {/* Bottom bar for private bookings - active */}
      {!isEvent && booking && canCancelBooking && (
        <View style={styles.bottomAction}>
          <View style={styles.priceInfo}>
            <Text style={styles.priceAmount}>{(priceTotal / 100).toFixed(0)}€</Text>
            <Text style={styles.priceLabel}> total</Text>
          </View>
          <Button
            title={isCancelling ? 'Cancelling...' : 'Cancel Booking'}
            onPress={handleCancelBooking}
            style={styles.cancelBookingButton}
            disabled={isCancelling}
          />
        </View>
      )}

      {/* Bottom bar for private bookings - terminal status */}
      {!isEvent && booking && isBookingTerminal && (
        <View style={styles.bottomAction}>
          <View style={styles.joinedIndicator}>
            <Ionicons
              name={bookingStatus === 'REFUNDED' ? 'cash-outline' : 'close-circle'}
              size={24}
              color={getStatusColor(bookingStatus)}
            />
            <Text style={[styles.joinedText, { color: getStatusColor(bookingStatus) }]}>
              {getStatusLabel(bookingStatus)}
            </Text>
          </View>
        </View>
      )}

      {/* Team Selection Modal - kept for backwards compatibility */}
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

      {/* Payment Confirmation Modal */}
      {showPaymentConfirmation && event && (
        <View style={styles.modalOverlay}>
          <View style={styles.paymentConfirmModal}>
            <Text style={styles.paymentConfirmTitle}>Confirm Booking</Text>

            {/* Match Details */}
            <View style={styles.paymentConfirmDetails}>
              <View style={styles.paymentConfirmRow}>
                <Ionicons name="location-outline" size={18} color={colors.textSecondary} />
                <Text style={styles.paymentConfirmLabel}>{clubName}</Text>
              </View>
              <View style={styles.paymentConfirmRow}>
                <Ionicons name="tennisball-outline" size={18} color={colors.textSecondary} />
                <Text style={styles.paymentConfirmLabel}>{courtName}</Text>
              </View>
              <View style={styles.paymentConfirmRow}>
                <Ionicons name="calendar-outline" size={18} color={colors.textSecondary} />
                <Text style={styles.paymentConfirmLabel}>
                  {formatMatchDate(startAt)} at {formatMatchTime(startAt)}
                </Text>
              </View>
              <View style={styles.paymentConfirmRow}>
                <Ionicons name="time-outline" size={18} color={colors.textSecondary} />
                <Text style={styles.paymentConfirmLabel}>{calculateDuration(startAt, endAt)}</Text>
              </View>
              <View style={styles.paymentConfirmRow}>
                <Ionicons name="people-outline" size={18} color={colors.textSecondary} />
                <Text style={styles.paymentConfirmLabel}>
                  Joining {selectedTeam === 'TEAM1' ? 'Team 1' : 'Team 2'}
                </Text>
              </View>
            </View>

            {/* Price Summary */}
            <View style={styles.paymentConfirmPriceSummary}>
              <Text style={styles.paymentConfirmPriceLabel}>Your share (1/4 of court)</Text>
              <Text style={styles.paymentConfirmPriceAmount}>
                {(paymentAmount / 100).toFixed(2)}€
              </Text>
            </View>

            {/* Action Buttons */}
            <View style={styles.paymentConfirmActions}>
              <Button
                title={isJoining ? 'Processing...' : 'Pay & Join'}
                onPress={handleConfirmPayment}
                disabled={isJoining}
                style={styles.paymentConfirmPayButton}
              />
              <TouchableOpacity
                style={styles.paymentConfirmCancelButton}
                onPress={handleCancelPaymentConfirmation}
                disabled={isJoining}
              >
                <Text style={styles.paymentConfirmCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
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

      {/* Booking Success Modal */}
      <BookingSuccessModal
        visible={showSuccessModal}
        clubName={clubName}
        courtName={courtName}
        date={startAt ? formatMatchDate(startAt) : ''}
        time={startAt ? formatMatchTime(startAt) : ''}
        pricePaid={`${(paymentAmount / 100).toFixed(2)}\u20AC`}
        onViewBooking={() => {
          setShowSuccessModal(false);
          fetchData();
        }}
        onGoHome={() => {
          setShowSuccessModal(false);
          navigation.navigate('Home');
        }}
      />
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
    ...typography.h3,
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
  },
  privateTagText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  statusTag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  statusTagText: {
    ...typography.caption,
    fontWeight: '600',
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
  // New horizontal row styles
  playersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
  },
  playerSlot: {
    alignItems: 'center',
    width: 70,
    paddingHorizontal: spacing.xs,
  },
  playerSlotName: {
    ...typography.caption,
    color: colors.text,
    marginTop: spacing.xs,
    textAlign: 'center',
    width: '100%',
  },
  emptySlot: {
    opacity: 0.7,
  },
  emptySlotJoinable: {
    opacity: 1,
  },
  emptyAvatarSmall: {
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
  emptyAvatarJoinable: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + '10',
  },
  emptySlotText: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
  emptySlotTextJoinable: {
    color: colors.primary,
    fontWeight: '600',
  },
  vsDivider: {
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vsTextSmall: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textTertiary,
  },
  hostBadgeSmall: {
    backgroundColor: colors.primary + '20',
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    marginTop: 4,
  },
  hostBadgeSmallText: {
    ...typography.caption,
    fontSize: 10,
    color: colors.primary,
    fontWeight: '600',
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
  cancelBookingButton: {
    minWidth: 140,
    backgroundColor: colors.error,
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
  // Payment Confirmation Modal styles
  paymentConfirmModal: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    margin: spacing.lg,
    width: '90%',
    maxWidth: 400,
  },
  paymentConfirmTitle: {
    ...typography.h3,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  paymentConfirmDetails: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  paymentConfirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  paymentConfirmLabel: {
    ...typography.body,
    color: colors.text,
    flex: 1,
  },
  paymentConfirmPriceSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginBottom: spacing.lg,
  },
  paymentConfirmPriceLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  paymentConfirmPriceAmount: {
    ...typography.h2,
    color: colors.text,
  },
  paymentConfirmActions: {
    gap: spacing.sm,
  },
  paymentConfirmPayButton: {
    width: '100%',
  },
  paymentConfirmCancelButton: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  paymentConfirmCancelText: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
