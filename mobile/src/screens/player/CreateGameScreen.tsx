import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Alert,
  ActivityIndicator,
  Modal,
  TouchableWithoutFeedback,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Button, PaymentCheckout, BookingSuccessModal } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { useBookings } from '../../contexts/BookingsContext';
import { useEvents } from '../../contexts/EventsContext';

// Payment method types
type PaymentMethodType = 'apple_pay' | 'card';

interface SavedCard {
  id: string;
  last4: string;
  brand: string;
  expiryMonth: number;
  expiryYear: number;
}

const SAVED_CARD_KEY = '@padeltime_saved_card';

interface CreateGameScreenProps {
  navigation: any;
  route: any;
}

type MatchType = 'competitive' | 'friendly';
type GenderOption = 'all' | 'mixed' | 'same';
type GameVisibility = 'private' | 'open';

// Types for available slots passed from CourtDetailScreen
interface AvailableSlotInfo {
  slotId?: string;
  courtId: string;
  startAt?: string;
  endAt?: string;
  price: number;
}

interface CourtInfo {
  id: string;
  name: string;
  type: 'INDOOR' | 'OUTDOOR';
  is_active: boolean;
}

const RACKET_RENTAL_PRICE = 5; // euros per racket
const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export const CreateGameScreen: React.FC<CreateGameScreenProps> = ({
  navigation,
  route,
}) => {
  const {
    clubId,
    clubName = 'Padel Club',
    date = 'Today',
    time = '18:00',
    startAt,
    endAt,
    duration = 90,
    bookingType,
    preselectedCourtId,
    availableSlots = [] as AvailableSlotInfo[],
    courts = [] as CourtInfo[],
    price = 24,
  } = route.params || {};

  const isPrivateMode = bookingType === 'private';

  const { user } = useAuth();
  const { createBooking } = useBookings();
  const { createEvent } = useEvents();

  // Build court options from passed data
  const courtOptions = courts.map((court: CourtInfo) => {
    const slotInfo = availableSlots.find((s: AvailableSlotInfo) => s.courtId === court.id);
    return {
      id: court.id,
      name: court.name,
      type: court.type === 'INDOOR' ? 'Indoor' : 'Outdoor',
      available: !!slotInfo,
      slotId: slotInfo?.slotId || null,
      startAt: slotInfo?.startAt || startAt || null,
      endAt: slotInfo?.endAt || endAt || null,
      price: slotInfo?.price || price,
    };
  });

  // Find first available court (prefer preselected)
  const preselectedCourt = preselectedCourtId
    ? courtOptions.find((c: { id: string; available: boolean }) => c.id === preselectedCourtId && c.available)
    : undefined;
  const firstAvailableCourt = preselectedCourt || courtOptions.find((c: { available: boolean }) => c.available) || courtOptions[0];

  // Count available courts to decide whether to show court picker
  const availableCourtCount = courtOptions.filter((c: { available: boolean }) => c.available).length;
  const showCourtPicker = !isPrivateMode || availableCourtCount > 1;

  const [matchType, setMatchType] = useState<MatchType>('friendly');
  const [genderOption, setGenderOption] = useState<GenderOption>('all');
  const [gameVisibility, setGameVisibility] = useState<GameVisibility>(isPrivateMode ? 'private' : 'open');
  const [selectedCourt, setSelectedCourt] = useState(firstAvailableCourt);
  const [racketsNeeded, setRacketsNeeded] = useState(0);

  // Payment state
  const [showBookingSummary, setShowBookingSummary] = useState(false);
  const [showPaymentMethodModal, setShowPaymentMethodModal] = useState(false);
  const [showPaymentCheckout, setShowPaymentCheckout] = useState(false);
  const [paymentClientSecret, setPaymentClientSecret] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethodType | null>(null);
  const [savedCard, setSavedCard] = useState<SavedCard | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  // Ref to prevent duplicate payment requests (state updates are async, refs are immediate)
  const isPaymentInFlight = useRef(false);

  // Load saved card on mount
  useEffect(() => {
    loadSavedCard();
  }, []);

  const loadSavedCard = async () => {
    try {
      const cardJson = await AsyncStorage.getItem(SAVED_CARD_KEY);
      if (cardJson) {
        const card = JSON.parse(cardJson) as SavedCard;
        setSavedCard(card);
        setSelectedPaymentMethod('card');
      }
    } catch (error) {
      console.error('Failed to load saved card:', error);
    }
  };

  const saveCard = async (card: SavedCard) => {
    try {
      await AsyncStorage.setItem(SAVED_CARD_KEY, JSON.stringify(card));
      setSavedCard(card);
    } catch (error) {
      console.error('Failed to save card:', error);
    }
  };

  const removeSavedCard = async () => {
    try {
      await AsyncStorage.removeItem(SAVED_CARD_KEY);
      setSavedCard(null);
      setSelectedPaymentMethod(null);
    } catch (error) {
      console.error('Failed to remove saved card:', error);
    }
  };

  const getCardBrandIcon = (brand: string) => {
    switch (brand.toLowerCase()) {
      case 'visa':
        return 'card';
      case 'mastercard':
        return 'card';
      case 'amex':
        return 'card';
      default:
        return 'card-outline';
    }
  };

  // Calculate totals - use selected court's price
  const racketTotal = racketsNeeded * RACKET_RENTAL_PRICE;
  const selectedCourtPrice = selectedCourt?.price || price;
  const courtPrice = gameVisibility === 'private' ? selectedCourtPrice : Math.ceil(selectedCourtPrice / 4);
  const total = courtPrice + racketTotal;

  const getGenderLabel = (option: GenderOption) => {
    if (option === 'all') return 'All Players';
    if (option === 'mixed') return 'Mixed';
    return user?.gender?.toLowerCase() === 'male' ? 'Men Only' : 'Women Only';
  };

  const handleContinueToPayment = () => {
    // Need either a slotId or court + time info
    if (!selectedCourt?.available) {
      Alert.alert(
        'No Court Selected',
        'Please select an available court to continue.',
        [{ text: 'OK' }]
      );
      return;
    }

    if (!selectedCourt.slotId && (!selectedCourt.startAt || !selectedCourt.endAt)) {
      Alert.alert(
        'Booking Error',
        'Missing time information. Please go back and select a time slot.',
        [{ text: 'OK' }]
      );
      return;
    }

    // Show booking summary modal
    setShowBookingSummary(true);
  };

  // Validate payment amount before processing
  const validatePaymentAmount = (amount: number): { valid: boolean; error?: string } => {
    if (typeof amount !== 'number' || isNaN(amount)) {
      return { valid: false, error: 'Invalid payment amount. Please try again.' };
    }
    if (amount <= 0) {
      return { valid: false, error: 'Payment amount must be greater than zero.' };
    }
    if (amount > 1000) {
      return { valid: false, error: 'Payment amount exceeds maximum allowed (€1000). Please contact support.' };
    }
    // Check for reasonable precision (avoid floating point issues)
    if (!Number.isFinite(amount)) {
      return { valid: false, error: 'Invalid payment amount. Please try again.' };
    }
    return { valid: true };
  };

  // Shared function to create booking or event and get payment intent
  const initiatePayment = useCallback(async (): Promise<boolean> => {
    if (!selectedCourt?.available) {
      Alert.alert('Error', 'Please select a court first.');
      return false;
    }

    // Validate payment amount before proceeding
    const validation = validatePaymentAmount(total);
    if (!validation.valid) {
      Alert.alert('Payment Error', validation.error || 'Invalid payment amount.');
      return false;
    }

    // Prevent duplicate requests using ref (immediate check)
    if (isPaymentInFlight.current) {
      console.log('Payment already in flight, ignoring duplicate request');
      return false;
    }

    isPaymentInFlight.current = true;
    setIsProcessingPayment(true);

    try {
      let result;
      const totalAmount = Math.round(total * 100); // Convert to cents (rounded to avoid floating point issues)

      // Build booking params: use slotId if available, otherwise court_id+times
      const bookingParams: string | { court_id: string; start_at: string; end_at: string } =
        selectedCourt.slotId
          ? selectedCourt.slotId
          : { court_id: selectedCourt.id, start_at: selectedCourt.startAt!, end_at: selectedCourt.endAt! };

      if (gameVisibility === 'private') {
        // Create private booking
        result = await createBooking(bookingParams);
      } else {
        // Create public event — still needs slot_id for events API
        const slotId = typeof bookingParams === 'string' ? bookingParams : null;
        if (!slotId) {
          // For open matches without a pre-existing slot, create as private for now
          // TODO: update events API to support court_id+times
          result = await createBooking(bookingParams);
        } else {
          const genderRule = genderOption === 'same' ? 'SAME_GENDER' : 'MIXED';
          const apiMatchType = matchType === 'competitive' ? 'COMPETITIVE' : 'FRIENDLY';

          result = await createEvent({
            slot_id: slotId,
            gender_rule: genderRule,
            match_type: apiMatchType,
            bring_partner: false,
          });
        }
      }

      if (result.success && result.clientSecret) {
        setPaymentClientSecret(result.clientSecret);
        setPaymentAmount(totalAmount);
        setShowBookingSummary(false);
        setShowPaymentCheckout(true);
        return true;
      } else {
        Alert.alert(
          'Error',
          result.error || 'Failed to create booking. Please try again.',
          [{ text: 'OK' }]
        );
        return false;
      }
    } catch (error: any) {
      Alert.alert(
        'Error',
        error.message || 'An unexpected error occurred. Please try again.',
        [{ text: 'OK' }]
      );
      return false;
    } finally {
      isPaymentInFlight.current = false;
      setIsProcessingPayment(false);
    }
  }, [selectedCourt, total, gameVisibility, genderOption, matchType, createBooking, createEvent]);

  const handleConfirmAndPay = async () => {
    await initiatePayment();
  };

  const handlePaymentSuccess = async (paymentIntentId: string) => {
    setShowPaymentCheckout(false);

    // If user added a new card (no saved card yet), save a placeholder
    // In a real app, you'd get card details from the payment intent via backend
    if (!savedCard && selectedPaymentMethod !== 'apple_pay') {
      // Save a placeholder card - in production, fetch actual card details from backend
      const newCard: SavedCard = {
        id: paymentIntentId,
        last4: '4242', // Placeholder - would come from Stripe
        brand: 'visa', // Placeholder - would come from Stripe
        expiryMonth: 12,
        expiryYear: new Date().getFullYear() + 3,
      };
      await saveCard(newCard);
      setSelectedPaymentMethod('card');
    }

    setShowSuccessModal(true);
  };

  const handlePaymentError = (error: string) => {
    setShowPaymentCheckout(false);
    Alert.alert(
      'Payment Failed',
      error || 'Your payment could not be processed. Please try again.',
      [{ text: 'OK' }]
    );
  };

  const handleAddCard = async () => {
    // When user wants to add a new card, we need to create a booking/event first
    // to get a payment intent, then show the Stripe checkout
    await initiatePayment();
  };

  const handlePaymentCancel = () => {
    setShowPaymentCheckout(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isPrivateMode ? 'Book Court' : 'Create Game'}</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Booking Summary */}
        <View style={styles.bookingSummary}>
          <View style={styles.summaryIcon}>
            <Ionicons name="tennisball" size={24} color={colors.primary} />
          </View>
          <View style={styles.summaryInfo}>
            <Text style={styles.summaryCourtName} numberOfLines={1}>{clubName}</Text>
            <Text style={styles.summaryDateTime}>
              {date} at {time}
            </Text>
          </View>
          <View style={styles.summaryPrice}>
            <Text style={styles.priceAmount}>{selectedCourtPrice}€</Text>
            <Text style={styles.priceLabel}>/{duration}min</Text>
          </View>
        </View>

        {/* Game Type — hidden in private mode (always private) */}
        {!isPrivateMode && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Game Type</Text>
            <TouchableOpacity
              style={[
                styles.visibilityCard,
                gameVisibility === 'open' && styles.visibilityCardActive,
              ]}
              onPress={() => setGameVisibility('open')}
            >
              <View style={styles.visibilityCardHeader}>
                <View style={styles.visibilityIconContainer}>
                  <Ionicons
                    name="globe-outline"
                    size={22}
                    color={gameVisibility === 'open' ? colors.primary : colors.textSecondary}
                  />
                </View>
                <View style={styles.visibilityCardInfo}>
                  <Text
                    style={[
                      styles.visibilityCardTitle,
                      gameVisibility === 'open' && styles.visibilityCardTitleActive,
                    ]}
                  >
                    Open Match
                  </Text>
                  <Text style={styles.visibilityCardDescription}>
                    Find players to share the court and split the cost
                  </Text>
                </View>
                <View style={styles.radioOuter}>
                  {gameVisibility === 'open' && <View style={styles.radioInner} />}
                </View>
              </View>
              {gameVisibility === 'open' && (
                <View style={styles.visibilityPriceInfo}>
                  <Text style={styles.visibilityPriceLabel}>Your share:</Text>
                  <Text style={styles.visibilityPriceValue}>{Math.ceil(selectedCourtPrice / 4)}€</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.visibilityCard,
                gameVisibility === 'private' && styles.visibilityCardActive,
              ]}
              onPress={() => setGameVisibility('private')}
            >
              <View style={styles.visibilityCardHeader}>
                <View style={styles.visibilityIconContainer}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={22}
                    color={gameVisibility === 'private' ? colors.primary : colors.textSecondary}
                  />
                </View>
                <View style={styles.visibilityCardInfo}>
                  <Text
                    style={[
                      styles.visibilityCardTitle,
                      gameVisibility === 'private' && styles.visibilityCardTitleActive,
                    ]}
                  >
                    Private Booking
                  </Text>
                  <Text style={styles.visibilityCardDescription}>
                    Book the entire court for yourself and invite friends
                  </Text>
                </View>
                <View style={styles.radioOuter}>
                  {gameVisibility === 'private' && <View style={styles.radioInner} />}
                </View>
              </View>
              {gameVisibility === 'private' && (
                <View style={styles.visibilityPriceInfo}>
                  <Text style={styles.visibilityPriceLabel}>Full court:</Text>
                  <Text style={styles.visibilityPriceValue}>{selectedCourtPrice}€</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Court Selection — hidden in private mode with single court */}
        {courtOptions.length > 0 && showCourtPicker && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Select Court</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.courtScrollContent}
            >
              {courtOptions.map((court: { id: string; name: string; type: string; available: boolean; slotId: string | null; startAt: string | null; endAt: string | null; price: number }) => (
                <TouchableOpacity
                  key={court.id}
                  style={[
                    styles.courtOption,
                    selectedCourt?.id === court.id && styles.courtOptionActive,
                    !court.available && styles.courtOptionUnavailable,
                  ]}
                  onPress={() => court.available && setSelectedCourt(court)}
                  disabled={!court.available}
                >
                  <Ionicons
                    name={court.type === 'Indoor' ? 'home' : 'sunny'}
                    size={18}
                    color={
                      !court.available
                        ? colors.textTertiary
                        : selectedCourt?.id === court.id
                        ? colors.primary
                        : colors.textSecondary
                    }
                  />
                  <View style={styles.courtTextContainer}>
                    <Text
                      style={[
                        styles.courtName,
                        selectedCourt?.id === court.id && styles.courtNameActive,
                        !court.available && styles.courtNameUnavailable,
                      ]}
                    >
                      {court.name}
                    </Text>
                    <Text
                      style={[
                        styles.courtType,
                        !court.available && styles.courtTypeUnavailable,
                      ]}
                    >
                      {court.available ? `${court.type} - ${court.price}€` : 'Unavailable'}
                    </Text>
                  </View>
                  {selectedCourt?.id === court.id && court.available && (
                    <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Match Type - Commented out for MVP (no ranking/points system yet) */}
        {/* All matches are created as FRIENDLY by default */}
        {/* {gameVisibility === 'open' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Match Type</Text>
            <View style={styles.optionRow}>
              <TouchableOpacity
                style={[
                  styles.optionCard,
                  matchType === 'friendly' && styles.optionCardActive,
                ]}
                onPress={() => setMatchType('friendly')}
              >
                <Ionicons
                  name="heart-outline"
                  size={24}
                  color={matchType === 'friendly' ? colors.primary : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.optionCardTitle,
                    matchType === 'friendly' && styles.optionCardTitleActive,
                  ]}
                >
                  Friendly
                </Text>
                <Text style={styles.optionCardDescription}>
                  Just for fun
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.optionCard,
                  matchType === 'competitive' && styles.optionCardActive,
                ]}
                onPress={() => setMatchType('competitive')}
              >
                <Ionicons
                  name="trophy-outline"
                  size={24}
                  color={matchType === 'competitive' ? colors.primary : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.optionCardTitle,
                    matchType === 'competitive' && styles.optionCardTitleActive,
                  ]}
                >
                  Competitive
                </Text>
                <Text style={styles.optionCardDescription}>
                  Ranked match
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )} */}

        {/* Gender Selection - Only for Open Matches (hidden in private mode) */}
        {gameVisibility === 'open' && !isPrivateMode && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Who Can Join</Text>
            <View style={styles.genderOptions}>
              {(['all', 'mixed', 'same'] as GenderOption[]).map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.genderOption,
                    genderOption === option && styles.genderOptionActive,
                  ]}
                  onPress={() => setGenderOption(option)}
                >
                  <Ionicons
                    name={
                      option === 'all'
                        ? 'people'
                        : option === 'mixed'
                        ? 'male-female'
                        : user?.gender?.toLowerCase() === 'male'
                        ? 'male'
                        : 'female'
                    }
                    size={20}
                    color={genderOption === option ? colors.primary : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.genderOptionText,
                      genderOption === option && styles.genderOptionTextActive,
                    ]}
                  >
                    {getGenderLabel(option)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Racket Rental */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Need Rackets?</Text>
          <View style={styles.racketCard}>
            <View style={styles.racketInfo}>
              <Ionicons name="tennisball-outline" size={24} color={colors.primary} />
              <View style={styles.racketTextContainer}>
                <Text style={styles.racketTitle}>Racket Rental</Text>
                <Text style={styles.racketPrice}>{RACKET_RENTAL_PRICE}€ per racket</Text>
              </View>
            </View>
            <View style={styles.racketCounter}>
              <TouchableOpacity
                style={[styles.counterButton, racketsNeeded === 0 && styles.counterButtonDisabled]}
                onPress={() => setRacketsNeeded(Math.max(0, racketsNeeded - 1))}
                disabled={racketsNeeded === 0}
              >
                <Ionicons
                  name="remove"
                  size={20}
                  color={racketsNeeded === 0 ? colors.textTertiary : colors.primary}
                />
              </TouchableOpacity>
              <Text style={styles.counterValue}>{racketsNeeded}</Text>
              <TouchableOpacity
                style={[styles.counterButton, racketsNeeded === 4 && styles.counterButtonDisabled]}
                onPress={() => setRacketsNeeded(Math.min(4, racketsNeeded + 1))}
                disabled={racketsNeeded === 4}
              >
                <Ionicons
                  name="add"
                  size={20}
                  color={racketsNeeded === 4 ? colors.textTertiary : colors.primary}
                />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Cancellation Policy */}
        <View style={styles.section}>
          <View style={styles.policyCard}>
            <Ionicons name="information-circle" size={20} color={colors.warning} />
            <View style={styles.policyTextContainer}>
              <Text style={styles.policyTitle}>Cancellation Policy</Text>
              <Text style={styles.policyDescription}>
                Free cancellation up to 24 hours before your booking. No refunds for cancellations within 24 hours.
              </Text>
            </View>
          </View>
        </View>

        {/* Price Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Price Summary</Text>
          <View style={styles.priceBreakdown}>
            <View style={styles.priceRow}>
              <Text style={styles.priceRowLabel}>
                {gameVisibility === 'private' ? 'Court booking' : 'Your share (1/4)'}
              </Text>
              <Text style={styles.priceRowValue}>{courtPrice}€</Text>
            </View>
            {racketsNeeded > 0 && (
              <View style={styles.priceRow}>
                <Text style={styles.priceRowLabel}>
                  Racket rental ({racketsNeeded}x)
                </Text>
                <Text style={styles.priceRowValue}>{racketTotal}€</Text>
              </View>
            )}
            <View style={styles.priceDivider} />
            <View style={styles.priceRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>{total}€</Text>
            </View>
          </View>
        </View>

        <View style={styles.bottomPadding} />
      </ScrollView>

      {/* Bottom Action */}
      <View style={styles.bottomAction}>
        <View style={styles.totalInfo}>
          <Text style={styles.bottomTotalLabel}>Total</Text>
          <Text style={styles.bottomTotalAmount}>{total}€</Text>
        </View>
        <Button
          title={isProcessingPayment ? 'Processing...' : 'Continue to Payment'}
          onPress={handleContinueToPayment}
          style={styles.continueButton}
          disabled={isProcessingPayment}
        />
        {isProcessingPayment && (
          <View style={styles.processingOverlay}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.processingText}>Creating booking...</Text>
          </View>
        )}
      </View>

      {/* Payment Review Modal */}
      <Modal
        visible={showBookingSummary}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowBookingSummary(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowBookingSummary(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.bottomSheet}>
                {/* Handle */}
                <View style={styles.sheetHandleArea}>
                  <View style={styles.sheetHandle} />
                </View>

                {/* Header */}
                <View style={styles.sheetHeader}>
                  <View style={styles.placeholder} />
                  <Text style={styles.sheetTitle}>Payment Review</Text>
                  <TouchableOpacity
                    style={styles.backButtonSmall}
                    onPress={() => setShowBookingSummary(false)}
                  >
                    <Ionicons name="close" size={24} color={colors.text} />
                  </TouchableOpacity>
                </View>

                <ScrollView style={styles.sheetContent} showsVerticalScrollIndicator={false}>
                  {/* Booking Details - No header label */}
                  <View style={styles.sheetSection}>
                    <View style={styles.detailRow}>
                      <Ionicons name="location-outline" size={20} color={colors.textSecondary} />
                      <Text style={styles.detailText}>{clubName}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Ionicons name="grid-outline" size={20} color={colors.textSecondary} />
                      <Text style={styles.detailText}>
                        {selectedCourt?.name || 'Court'} ({selectedCourt?.type || 'Outdoor'})
                      </Text>
                    </View>
                  </View>

                  {/* Extras Section */}
                  <View style={styles.sheetSection}>
                    <Text style={styles.sheetSectionTitle}>Extras</Text>
                    <View style={styles.sheetRacketCard}>
                      <View style={styles.sheetRacketInfo}>
                        <Ionicons name="tennisball-outline" size={24} color={colors.primary} />
                        <View>
                          <Text style={styles.sheetRacketTitle}>Racket Rental</Text>
                          <Text style={styles.sheetRacketPrice}>{RACKET_RENTAL_PRICE}€ each</Text>
                        </View>
                      </View>
                      <View style={styles.sheetRacketCounter}>
                        <TouchableOpacity
                          style={[
                            styles.sheetCounterButton,
                            racketsNeeded === 0 && styles.sheetCounterButtonDisabled,
                          ]}
                          onPress={() => setRacketsNeeded(Math.max(0, racketsNeeded - 1))}
                          disabled={racketsNeeded === 0}
                        >
                          <Ionicons
                            name="remove"
                            size={18}
                            color={racketsNeeded === 0 ? colors.textTertiary : colors.primary}
                          />
                        </TouchableOpacity>
                        <Text style={styles.sheetCounterValue}>{racketsNeeded}</Text>
                        <TouchableOpacity
                          style={[
                            styles.sheetCounterButton,
                            racketsNeeded === 4 && styles.sheetCounterButtonDisabled,
                          ]}
                          onPress={() => setRacketsNeeded(Math.min(4, racketsNeeded + 1))}
                          disabled={racketsNeeded === 4}
                        >
                          <Ionicons
                            name="add"
                            size={18}
                            color={racketsNeeded === 4 ? colors.textTertiary : colors.primary}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>

                  {/* Price Summary */}
                  <View style={styles.sheetSection}>
                    <Text style={styles.sheetSectionTitle}>Price Summary</Text>
                    <View style={styles.detailCard}>
                      <View style={styles.summaryRow}>
                        <Text style={styles.summaryRowLabel}>
                          {gameVisibility === 'private' ? 'Court booking' : 'Your share (1/4)'}
                        </Text>
                        <Text style={styles.summaryRowValue}>{courtPrice}€</Text>
                      </View>
                      {racketsNeeded > 0 && (
                        <View style={styles.summaryRow}>
                          <Text style={styles.summaryRowLabel}>
                            Racket rental ({racketsNeeded}x)
                          </Text>
                          <Text style={styles.summaryRowValue}>{racketTotal}€</Text>
                        </View>
                      )}
                      <View style={styles.sheetDivider} />
                      <View style={styles.summaryRow}>
                        <Text style={styles.sheetTotalLabel}>Total</Text>
                        <Text style={styles.sheetTotalValue}>{total}€</Text>
                      </View>
                    </View>
                  </View>

                  {/* Payment Method */}
                  <View style={styles.sheetSection}>
                    <Text style={styles.sheetSectionTitle}>Payment Method</Text>

                    {/* Apple Pay Option (iOS only) */}
                    {Platform.OS === 'ios' && (
                      <TouchableOpacity
                        style={[
                          styles.paymentMethodOption,
                          selectedPaymentMethod === 'apple_pay' && styles.paymentMethodOptionActive,
                        ]}
                        onPress={() => setSelectedPaymentMethod('apple_pay')}
                      >
                        <View style={styles.applePayIcon}>
                          <Ionicons name="logo-apple" size={24} color={colors.textInverse} />
                        </View>
                        <Text style={styles.paymentMethodText}>Apple Pay</Text>
                        <View style={styles.radioOuter}>
                          {selectedPaymentMethod === 'apple_pay' && <View style={styles.radioInner} />}
                        </View>
                      </TouchableOpacity>
                    )}

                    {/* Saved Card Option */}
                    {savedCard ? (
                      <TouchableOpacity
                        style={[
                          styles.paymentMethodOption,
                          selectedPaymentMethod === 'card' && styles.paymentMethodOptionActive,
                        ]}
                        onPress={() => setSelectedPaymentMethod('card')}
                      >
                        <View style={styles.cardIcon}>
                          <Ionicons name={getCardBrandIcon(savedCard.brand)} size={24} color={colors.primary} />
                        </View>
                        <View style={styles.cardInfo}>
                          <Text style={styles.paymentMethodText}>
                            {savedCard.brand.charAt(0).toUpperCase() + savedCard.brand.slice(1)} •••• {savedCard.last4}
                          </Text>
                          <Text style={styles.cardNumber}>
                            Expires {savedCard.expiryMonth.toString().padStart(2, '0')}/{savedCard.expiryYear.toString().slice(-2)}
                          </Text>
                        </View>
                        <View style={styles.radioOuter}>
                          {selectedPaymentMethod === 'card' && <View style={styles.radioInner} />}
                        </View>
                      </TouchableOpacity>
                    ) : null}

                    {/* Add Payment Method Button */}
                    <TouchableOpacity
                      style={styles.addPaymentButton}
                      onPress={() => setShowPaymentMethodModal(true)}
                    >
                      <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
                      <Text style={styles.addPaymentText}>
                        {savedCard ? 'Change Payment Method' : 'Add Payment Method'}
                      </Text>
                      <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.bottomPadding} />
                </ScrollView>

                {/* Bottom Action */}
                <View style={styles.sheetBottom}>
                  <Button
                    title={isProcessingPayment ? 'Processing...' : `Pay ${total}€`}
                    onPress={handleConfirmAndPay}
                    style={styles.payButton}
                    disabled={isProcessingPayment || !selectedPaymentMethod}
                  />
                </View>

                {isProcessingPayment && (
                  <View style={styles.processingOverlay}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={styles.processingText}>Reserving your slot...</Text>
                  </View>
                )}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Add Payment Method Modal */}
      <Modal
        visible={showPaymentMethodModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowPaymentMethodModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowPaymentMethodModal(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.setupSheet}>
                {/* Handle */}
                <View style={styles.sheetHandleArea}>
                  <View style={styles.sheetHandle} />
                </View>

                {/* Header */}
                <View style={styles.sheetHeader}>
                  <View style={styles.placeholder} />
                  <Text style={styles.sheetTitle}>Add Payment Method</Text>
                  <TouchableOpacity
                    style={styles.backButtonSmall}
                    onPress={() => setShowPaymentMethodModal(false)}
                  >
                    <Ionicons name="close" size={24} color={colors.text} />
                  </TouchableOpacity>
                </View>

                <View style={styles.setupContent}>
                  {/* Apple Pay Option (iOS only) */}
                  {Platform.OS === 'ios' && (
                    <TouchableOpacity
                      style={styles.setupOption}
                      onPress={() => {
                        setSelectedPaymentMethod('apple_pay');
                        setShowPaymentMethodModal(false);
                      }}
                    >
                      <View style={styles.applePayIcon}>
                        <Ionicons name="logo-apple" size={24} color={colors.textInverse} />
                      </View>
                      <View style={styles.setupOptionInfo}>
                        <Text style={styles.setupOptionTitle}>Apple Pay</Text>
                        <Text style={styles.setupOptionDescription}>Pay securely with Face ID or Touch ID</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
                    </TouchableOpacity>
                  )}

                  {/* Credit/Debit Card Option */}
                  <TouchableOpacity
                    style={styles.setupOption}
                    onPress={() => {
                      setShowPaymentMethodModal(false);
                      // Proceed to card entry - this will trigger Stripe checkout
                      handleAddCard();
                    }}
                  >
                    <View style={styles.cardIconLarge}>
                      <Ionicons name="card-outline" size={24} color={colors.primary} />
                    </View>
                    <View style={styles.setupOptionInfo}>
                      <Text style={styles.setupOptionTitle}>Credit / Debit Card</Text>
                      <Text style={styles.setupOptionDescription}>Add a card for faster checkout</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
                  </TouchableOpacity>

                  {/* Remove Saved Card (if exists) */}
                  {savedCard && (
                    <TouchableOpacity
                      style={[styles.setupOption, { marginTop: spacing.md }]}
                      onPress={() => {
                        Alert.alert(
                          'Remove Card',
                          `Remove ${savedCard.brand} •••• ${savedCard.last4}?`,
                          [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Remove',
                              style: 'destructive',
                              onPress: () => {
                                removeSavedCard();
                                setShowPaymentMethodModal(false);
                              },
                            },
                          ]
                        );
                      }}
                    >
                      <View style={[styles.cardIconLarge, { backgroundColor: colors.error + '20' }]}>
                        <Ionicons name="trash-outline" size={24} color={colors.error} />
                      </View>
                      <View style={styles.setupOptionInfo}>
                        <Text style={[styles.setupOptionTitle, { color: colors.error }]}>Remove Saved Card</Text>
                        <Text style={styles.setupOptionDescription}>
                          {savedCard.brand} •••• {savedCard.last4}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Payment Checkout Modal */}
      {paymentClientSecret && (
        <PaymentCheckout
          visible={showPaymentCheckout}
          clientSecret={paymentClientSecret}
          amount={paymentAmount}
          currency="eur"
          onSuccess={handlePaymentSuccess}
          onCancel={handlePaymentCancel}
          onError={handlePaymentError}
        />
      )}

      {/* Booking Success Modal */}
      <BookingSuccessModal
        visible={showSuccessModal}
        clubName={clubName}
        courtName={selectedCourt?.name || 'Court'}
        date={date}
        time={time}
        pricePaid={`${total}\u20AC`}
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
  backButtonSmall: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -spacing.sm,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.text,
  },
  placeholder: {
    width: 40,
  },
  bookingSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
  },
  summaryIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryLight + '20',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  summaryInfo: {
    flex: 1,
  },
  summaryCourtName: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  summaryDateTime: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  summaryPrice: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  priceAmount: {
    ...typography.h3,
    color: colors.primary,
  },
  priceLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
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
  sectionSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    marginTop: -spacing.xs,
  },
  optionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  optionCard: {
    flex: 1,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    gap: spacing.xs,
  },
  optionCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight + '10',
  },
  optionCardTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  optionCardTitleActive: {
    color: colors.primary,
  },
  optionCardDescription: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  genderOptions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  genderOption: {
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
  genderOptionActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight + '10',
  },
  genderOptionText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  genderOptionTextActive: {
    color: colors.primary,
  },
  // Court Selection Styles
  courtScrollContent: {
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
  courtOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.backgroundSecondary,
    gap: spacing.sm,
  },
  courtOptionActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight + '10',
  },
  courtOptionUnavailable: {
    opacity: 0.5,
    backgroundColor: colors.backgroundTertiary,
  },
  courtTextContainer: {
    marginRight: spacing.xs,
  },
  courtName: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.text,
  },
  courtNameActive: {
    color: colors.primary,
  },
  courtNameUnavailable: {
    color: colors.textTertiary,
  },
  courtType: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  courtTypeUnavailable: {
    color: colors.textTertiary,
  },
  visibilityCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  visibilityCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight + '10',
  },
  visibilityCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  visibilityIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  visibilityCardInfo: {
    flex: 1,
  },
  visibilityCardTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  visibilityCardTitleActive: {
    color: colors.primary,
  },
  visibilityCardDescription: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.primary,
  },
  visibilityPriceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  visibilityPriceLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  visibilityPriceValue: {
    ...typography.body,
    fontWeight: '600',
    color: colors.primary,
  },
  racketCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
  },
  racketInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  racketTextContainer: {
    gap: 2,
  },
  racketTitle: {
    ...typography.body,
    fontWeight: '500',
    color: colors.text,
  },
  racketPrice: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  racketCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  counterButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterButtonDisabled: {
    borderColor: colors.border,
  },
  counterValue: {
    ...typography.h3,
    color: colors.text,
    minWidth: 24,
    textAlign: 'center',
  },
  policyCard: {
    flexDirection: 'row',
    padding: spacing.md,
    backgroundColor: '#FEF3C7',
    borderRadius: borderRadius.md,
    gap: spacing.sm,
  },
  policyTextContainer: {
    flex: 1,
  },
  policyTitle: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: '#92400E',
    marginBottom: 2,
  },
  policyDescription: {
    ...typography.caption,
    color: '#B45309',
    lineHeight: 18,
  },
  priceBreakdown: {
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  priceRowLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  priceRowValue: {
    ...typography.body,
    color: colors.text,
  },
  priceDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  totalLabel: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  totalValue: {
    ...typography.h3,
    color: colors.primary,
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
  totalInfo: {},
  bottomTotalLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  bottomTotalAmount: {
    ...typography.h2,
    color: colors.text,
  },
  continueButton: {
    minWidth: 180,
  },
  // Bottom Sheet Styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackground: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  bottomSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    height: SCREEN_HEIGHT * 0.85,
    paddingBottom: spacing.xl,
    overflow: 'hidden',
  },
  setupSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    height: SCREEN_HEIGHT * 0.45,
    paddingBottom: spacing.xxl,
    overflow: 'hidden',
  },
  sheetContent: {
    flex: 1,
    height: '100%',
  },
  sheetHandleArea: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    alignItems: 'center',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  sheetTitle: {
    ...typography.h3,
    color: colors.text,
    flex: 1,
    textAlign: 'center',
  },
  sheetSection: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  sheetSectionTitle: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.sm,
  },
  detailCard: {
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  detailText: {
    ...typography.body,
    color: colors.text,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  summaryRowLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  summaryRowValue: {
    ...typography.body,
    color: colors.text,
  },
  sheetDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  sheetTotalLabel: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  sheetTotalValue: {
    ...typography.h3,
    color: colors.primary,
  },
  // Sheet Racket Counter Styles
  sheetRacketCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
  },
  sheetRacketInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  sheetRacketTitle: {
    ...typography.body,
    fontWeight: '500',
    color: colors.text,
  },
  sheetRacketPrice: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  sheetRacketCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sheetCounterButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCounterButtonDisabled: {
    borderColor: colors.border,
  },
  sheetCounterValue: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    minWidth: 20,
    textAlign: 'center',
  },
  // Payment Method Styles
  paymentMethodOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  paymentMethodOptionActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight + '10',
  },
  applePayIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.primaryLight + '20',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  cardInfo: {
    flex: 1,
  },
  paymentMethodText: {
    ...typography.body,
    fontWeight: '500',
    color: colors.text,
    flex: 1,
  },
  cardNumber: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  addPaymentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    gap: spacing.sm,
  },
  addPaymentText: {
    ...typography.body,
    fontWeight: '500',
    color: colors.primary,
    flex: 1,
  },
  sheetBottom: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  payButton: {
    width: '100%',
  },
  // Payment Setup Styles
  setupContent: {
    padding: spacing.lg,
  },
  setupOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  setupOptionInfo: {
    flex: 1,
    marginLeft: spacing.md,
  },
  setupOptionTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  setupOptionDescription: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  cardIconLarge: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.primaryLight + '20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  processingText: {
    ...typography.body,
    color: colors.textInverse,
    marginTop: spacing.sm,
  },
});
