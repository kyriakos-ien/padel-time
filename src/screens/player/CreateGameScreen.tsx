import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Modal,
  Animated,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface CreateGameScreenProps {
  navigation: any;
  route: any;
}

type MatchType = 'competitive' | 'friendly';
type GenderOption = 'all' | 'mixed' | 'same';
type GameVisibility = 'private' | 'open';
type SheetView = 'payment' | 'addMethod';

// Mock user data - in real app this would come from user context/store
const currentUser = {
  gender: 'male' as 'male' | 'female',
  skillLevel: 'intermediate',
};

// Mock available courts data
const availableCourts = [
  { id: '1', name: 'Court 1', type: 'Indoor', available: true },
  { id: '2', name: 'Court 2', type: 'Indoor', available: true },
  { id: '3', name: 'Court 3', type: 'Outdoor', available: true },
  { id: '4', name: 'Court 4', type: 'Outdoor', available: false },
  { id: '5', name: 'Court 5', type: 'Indoor', available: true },
];

const RACKET_RENTAL_PRICE = 5; // euros per racket
const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export const CreateGameScreen: React.FC<CreateGameScreenProps> = ({
  navigation,
  route,
}) => {
  const { courtName, courtNumber, date, time, price } = route.params || {
    courtName: 'Padel Club Barcelona',
    courtNumber: 'Court 3',
    date: 'Today',
    time: '18:00',
    price: 24,
  };

  const [matchType, setMatchType] = useState<MatchType>('friendly');
  const [genderOption, setGenderOption] = useState<GenderOption>('all');
  const [gameVisibility, setGameVisibility] = useState<GameVisibility>('open');
  const [selectedCourt, setSelectedCourt] = useState(availableCourts.find(c => c.available) || availableCourts[0]);
  const [racketsNeeded, setRacketsNeeded] = useState(0);

  // Single modal with different views
  const [showModal, setShowModal] = useState(false);
  const [sheetView, setSheetView] = useState<SheetView>('payment');

  const [savedPaymentMethod, setSavedPaymentMethod] = useState<'apple_pay' | 'card' | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'apple_pay' | 'card' | null>(null);

  // Animation for view transitions
  const slideAnim = useRef(new Animated.Value(0)).current;
  const { width: SCREEN_WIDTH } = Dimensions.get('window');

  const openPaymentSheet = () => {
    setSheetView('payment');
    slideAnim.setValue(0);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setSheetView('payment');
    slideAnim.setValue(0);
  };

  const goToAddMethod = () => {
    Animated.timing(slideAnim, {
      toValue: -SCREEN_WIDTH,
      duration: 250,
      useNativeDriver: true,
    }).start(() => {
      setSheetView('addMethod');
      slideAnim.setValue(SCREEN_WIDTH);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start();
    });
  };

  const goBackToPayment = () => {
    Animated.timing(slideAnim, {
      toValue: SCREEN_WIDTH,
      duration: 250,
      useNativeDriver: true,
    }).start(() => {
      setSheetView('payment');
      slideAnim.setValue(-SCREEN_WIDTH);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start();
    });
  };

  const handleSelectPaymentMethod = (method: 'apple_pay' | 'card') => {
    setSelectedPaymentMethod(method);
    setSavedPaymentMethod(method);
    goBackToPayment();
  };

  // Calculate totals
  const racketTotal = racketsNeeded * RACKET_RENTAL_PRICE;
  const courtPrice = gameVisibility === 'private' ? price : Math.ceil(price / 4);
  const total = courtPrice + racketTotal;

  const getGenderLabel = (option: GenderOption) => {
    if (option === 'all') return 'All Players';
    if (option === 'mixed') return 'Mixed';
    return currentUser.gender === 'male' ? 'Men Only' : 'Women Only';
  };

  const handleConfirmPayment = () => {
    closeModal();
    // TODO: Process payment
    navigation.goBack();
  };

  // Render Payment Review content
  const renderPaymentContent = () => (
    <>
      {/* Sheet Header */}
      <View style={styles.sheetHeader}>
        <Text style={styles.sheetTitle}>Payment Review</Text>
        <TouchableOpacity onPress={closeModal}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Booking Details */}
        <View style={styles.sheetSection}>
          <Text style={styles.sheetSectionTitle}>Booking Details</Text>
          <View style={styles.detailCard}>
            <View style={styles.detailRow}>
              <Ionicons name="calendar-outline" size={20} color={colors.textSecondary} />
              <Text style={styles.detailText}>{date} at {time}</Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="location-outline" size={20} color={colors.textSecondary} />
              <Text style={styles.detailText}>{courtName}</Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="grid-outline" size={20} color={colors.textSecondary} />
              <Text style={styles.detailText}>{selectedCourt.name} ({selectedCourt.type})</Text>
            </View>
          </View>
        </View>

        {/* Extras - Racket Rental */}
        <View style={styles.sheetSection}>
          <Text style={styles.sheetSectionTitle}>Extras</Text>
          <View style={styles.sheetRacketCard}>
            <View style={styles.sheetRacketInfo}>
              <Ionicons name="tennisball-outline" size={22} color={colors.primary} />
              <View>
                <Text style={styles.sheetRacketTitle}>Racket Rental</Text>
                <Text style={styles.sheetRacketPrice}>{RACKET_RENTAL_PRICE}€ each</Text>
              </View>
            </View>
            <View style={styles.sheetRacketCounter}>
              <TouchableOpacity
                style={[styles.sheetCounterButton, racketsNeeded === 0 && styles.sheetCounterButtonDisabled]}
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
                style={[styles.sheetCounterButton, racketsNeeded === 4 && styles.sheetCounterButtonDisabled]}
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
                {gameVisibility === 'private' ? 'Court booking' : 'Your share'}
              </Text>
              <Text style={styles.summaryRowValue}>{courtPrice}€</Text>
            </View>
            {racketsNeeded > 0 && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryRowLabel}>Racket rental ({racketsNeeded}x)</Text>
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
          {savedPaymentMethod ? (
            <>
              <TouchableOpacity
                style={[
                  styles.paymentMethodOption,
                  selectedPaymentMethod === 'apple_pay' && styles.paymentMethodOptionActive,
                ]}
                onPress={() => setSelectedPaymentMethod('apple_pay')}
              >
                <View style={styles.applePayIcon}>
                  <Ionicons name="logo-apple" size={20} color={colors.textInverse} />
                </View>
                <Text style={styles.paymentMethodText}>Apple Pay</Text>
                {selectedPaymentMethod === 'apple_pay' && (
                  <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.paymentMethodOption,
                  selectedPaymentMethod === 'card' && styles.paymentMethodOptionActive,
                ]}
                onPress={() => setSelectedPaymentMethod('card')}
              >
                <View style={styles.cardIcon}>
                  <Ionicons name="card" size={20} color={colors.primary} />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.paymentMethodText}>Debit Card</Text>
                  <Text style={styles.cardNumber}>•••• 4242</Text>
                </View>
                {selectedPaymentMethod === 'card' && (
                  <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
                )}
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              style={styles.addPaymentButton}
              onPress={goToAddMethod}
            >
              <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
              <Text style={styles.addPaymentText}>Add Payment Method</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>

        <View style={{ height: spacing.lg }} />
      </ScrollView>

      {/* Confirm Button */}
      <View style={styles.sheetBottom}>
        <Button
          title={
            selectedPaymentMethod === 'apple_pay'
              ? `Pay ${total}€ with Apple Pay`
              : `Pay ${total}€`
          }
          onPress={selectedPaymentMethod ? handleConfirmPayment : goToAddMethod}
          style={styles.payButton}
          disabled={!selectedPaymentMethod}
        />
      </View>
    </>
  );

  // Render Add Payment Method content
  const renderAddMethodContent = () => (
    <>
      {/* Header with back button */}
      <View style={styles.sheetHeader}>
        <TouchableOpacity onPress={goBackToPayment} style={styles.backButtonSmall}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.sheetTitle}>Add Payment Method</Text>
        <TouchableOpacity onPress={closeModal}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Payment Options */}
      <View style={styles.setupContent}>
        <TouchableOpacity
          style={styles.setupOption}
          onPress={() => handleSelectPaymentMethod('apple_pay')}
        >
          <View style={styles.applePayIcon}>
            <Ionicons name="logo-apple" size={24} color={colors.textInverse} />
          </View>
          <View style={styles.setupOptionInfo}>
            <Text style={styles.setupOptionTitle}>Apple Pay</Text>
            <Text style={styles.setupOptionDescription}>Fast and secure payments</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.setupOption}
          onPress={() => handleSelectPaymentMethod('card')}
        >
          <View style={styles.cardIconLarge}>
            <Ionicons name="card" size={24} color={colors.primary} />
          </View>
          <View style={styles.setupOptionInfo}>
            <Text style={styles.setupOptionTitle}>Debit or Credit Card</Text>
            <Text style={styles.setupOptionDescription}>Visa, Mastercard, Amex</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
        </TouchableOpacity>
      </View>
    </>
  );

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
        <Text style={styles.headerTitle}>Create Game</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Booking Summary */}
        <View style={styles.bookingSummary}>
          <View style={styles.summaryIcon}>
            <Ionicons name="tennisball" size={24} color={colors.primary} />
          </View>
          <View style={styles.summaryInfo}>
            <Text style={styles.summaryCourtName}>{courtName}</Text>
            <Text style={styles.summaryDateTime}>
              {date} at {time}
            </Text>
          </View>
          <View style={styles.summaryPrice}>
            <Text style={styles.priceAmount}>{price}€</Text>
            <Text style={styles.priceLabel}>/hr</Text>
          </View>
        </View>

        {/* Game Type */}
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
                <Text style={styles.visibilityPriceValue}>{Math.ceil(price / 4)}€</Text>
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
                <Text style={styles.visibilityPriceValue}>{price}€</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Court Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Court</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.courtScrollContent}
          >
            {availableCourts.map((court) => (
              <TouchableOpacity
                key={court.id}
                style={[
                  styles.courtOption,
                  selectedCourt.id === court.id && styles.courtOptionActive,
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
                      : selectedCourt.id === court.id
                      ? colors.primary
                      : colors.textSecondary
                  }
                />
                <View style={styles.courtTextContainer}>
                  <Text
                    style={[
                      styles.courtName,
                      selectedCourt.id === court.id && styles.courtNameActive,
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
                    {court.available ? court.type : 'Unavailable'}
                  </Text>
                </View>
                {selectedCourt.id === court.id && court.available && (
                  <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Match Type - Only for Open Matches */}
        {gameVisibility === 'open' && (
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
        )}

        {/* Gender Selection - Only for Open Matches */}
        {gameVisibility === 'open' && (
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
                        : currentUser.gender === 'male'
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
          title="Continue to Payment"
          onPress={openPaymentSheet}
          style={styles.continueButton}
        />
      </View>

      {/* Single Modal for both views */}
      <Modal
        visible={showModal}
        transparent
        animationType="slide"
        onRequestClose={closeModal}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackground}
            activeOpacity={1}
            onPress={closeModal}
          />
          <View style={sheetView === 'payment' ? styles.bottomSheet : styles.setupSheet}>
            {/* Handle */}
            <View style={styles.sheetHandleArea}>
              <View style={styles.sheetHandle} />
            </View>

            <Animated.View style={[styles.sheetContent, { transform: [{ translateX: slideAnim }] }]}>
              {sheetView === 'payment' ? renderPaymentContent() : renderAddMethodContent()}
            </Animated.View>
          </View>
        </View>
      </Modal>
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
    ...typography.body,
    fontWeight: '600',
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
});
