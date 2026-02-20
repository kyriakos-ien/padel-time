import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';

// Padel court images for display
const PADEL_COURT_IMAGES = [
  'https://dynamic-media-cdn.tripadvisor.com/media/photo-o/28/0e/dc/10/padel-courts.jpg?w=900&h=500&s=1',
  'https://cdn.prod.website-files.com/639778ab6f2e51ed2139df9a/67a332d3e877fbf6f80399c1_6602c529afcd4a8bc0f24bd4_club-de-padel-comprar-pistas-mejorset.webp',
  'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQSwB1MedNsh4NjgZ8s13EONynmzShnTw75lQ&s',
];
import { Ionicons } from '@expo/vector-icons';
import { Button, Badge } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { discoveryApi } from '../../services/api/discovery';
import { Club, Court, AvailabilitySlot, ClubAvailabilityResponse } from '../../services/api/types';

interface CourtDetailScreenProps {
  navigation: any;
  route: {
    params: {
      clubId: string;
      selectedDateIndex?: number;
    };
  };
}

// Generate next 14 days for date selector
const getNextSevenDays = () => {
  const days = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today = new Date();

  for (let i = 0; i < 14; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    days.push({
      id: i,
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : dayNames[date.getDay()],
      date: date,
    });
  }
  return days;
};

// Format date to YYYY-MM-DD in local timezone
const formatDateForApi = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// Format price from cents to euros
const formatPrice = (cents: number): number => {
  return cents / 100;
};

export const CourtDetailScreen: React.FC<CourtDetailScreenProps> = ({
  navigation,
  route,
}) => {
  const { clubId, selectedDateIndex: initialDateIndex } = route.params;

  const [club, setClub] = useState<Club | null>(null);
  const [availability, setAvailability] = useState<ClubAvailabilityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [selectedDateIndex, setSelectedDateIndex] = useState(initialDateIndex ?? 0);
  const [selectedDuration, setSelectedDuration] = useState<number | null>(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<AvailabilitySlot | null>(null);

  const dates = useMemo(() => getNextSevenDays(), []);
  const selectedDate = dates[selectedDateIndex];

  // Slot durations from the club (or availability response)
  const slotDurations = availability?.slot_durations || club?.slot_durations || [90];
  const activeDuration = selectedDuration || slotDurations[0] || 90;

  // Courts and slots come directly from the availability response
  const courts = availability?.courts || [];
  const slots = availability?.slots || [];

  // Fetch club data on mount
  const fetchClubData = useCallback(async () => {
    try {
      setError(null);
      const clubData = await discoveryApi.getClub(clubId);
      setClub(clubData);
      // Set default duration from club config
      if (clubData.slot_durations && clubData.slot_durations.length > 0 && !selectedDuration) {
        setSelectedDuration(clubData.slot_durations[0]);
      }
    } catch (err) {
      console.error('Failed to fetch club data:', err);
      setError('Failed to load club details');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clubId]);

  // Fetch availability when date or duration changes
  const fetchAvailability = useCallback(async () => {
    if (!selectedDate || !activeDuration) return;

    try {
      setSlotsLoading(true);
      setSlotsError(null);
      setSelectedTimeSlot(null);

      const dateStr = formatDateForApi(selectedDate.date);
      const data = await discoveryApi.getClubAvailability(clubId, dateStr, activeDuration);
      setAvailability(data);
    } catch (err) {
      console.error('Failed to fetch availability:', err);
      setAvailability(null);
      setSlotsError('Failed to load available times. Please try again.');
    } finally {
      setSlotsLoading(false);
    }
  }, [clubId, selectedDate, activeDuration]);

  useEffect(() => {
    fetchClubData();
  }, [fetchClubData]);

  useEffect(() => {
    fetchAvailability();
  }, [fetchAvailability]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchClubData().then(() => fetchAvailability());
  }, [fetchClubData, fetchAvailability]);

  const handleDateSelect = (index: number) => {
    setSelectedDateIndex(index);
    setSelectedTimeSlot(null);
  };

  const handleDurationSelect = (dur: number) => {
    setSelectedDuration(dur);
    setSelectedTimeSlot(null);
  };

  const handleTimeSlotSelect = (slot: AvailabilitySlot) => {
    if (slot.is_available) {
      setSelectedTimeSlot(slot);
    }
  };

  const handleBookNow = () => {
    if (selectedTimeSlot && club) {
      // Build available slots info for court selection on CreateGame
      const availableCourts = selectedTimeSlot.courts.filter(c => c.available);

      navigation.navigate('CreateGame', {
        clubId: club.id,
        clubName: club.name,
        date: selectedDate.label,
        time: selectedTimeSlot.time_label,
        startAt: selectedTimeSlot.start_at,
        endAt: selectedTimeSlot.end_at,
        duration: activeDuration,
        bookingType: 'private',
        preselectedCourtId: availableCourts.length === 1 ? availableCourts[0].court_id : undefined,
        // Pass available courts with court_id + start_at + end_at (no slotId needed)
        availableSlots: availableCourts.map(c => ({
          courtId: c.court_id,
          startAt: selectedTimeSlot.start_at,
          endAt: selectedTimeSlot.end_at,
          price: c.price_total != null ? formatPrice(c.price_total) : 0,
        })),
        // Pass courts info for display
        courts: courts.map(c => ({
          id: c.id,
          name: c.name,
          type: c.type,
          is_active: true,
        })),
        // Default price (min price of available slots)
        price: selectedTimeSlot.min_price != null ? formatPrice(selectedTimeSlot.min_price) : 0,
      });
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !club) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color={colors.textTertiary} />
          <Text style={styles.errorText}>{error || 'Club not found'}</Text>
          <Button title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </SafeAreaView>
    );
  }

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
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.headerButton}>
            <Ionicons name="heart-outline" size={24} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerButton}>
            <Ionicons name="share-outline" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {/* Image */}
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: PADEL_COURT_IMAGES[Math.abs(clubId.charCodeAt(0)) % PADEL_COURT_IMAGES.length] }}
            style={styles.clubImage}
            resizeMode="cover"
          />
          <View style={styles.courtCountBadge}>
            <Ionicons name="tennisball" size={14} color={colors.textInverse} />
            <Text style={styles.courtCountText}>{courts.length} courts</Text>
          </View>
        </View>

        <View style={styles.content}>
          {/* Title */}
          <View style={styles.titleSection}>
            <Text style={styles.title}>{club.name}</Text>
            <View style={styles.tagRow}>
              <Badge label={club.city} variant="default" size="small" />
              <Badge label={club.country} variant="default" size="small" />
            </View>
          </View>

          {/* Location */}
          <TouchableOpacity style={styles.locationRow}>
            <Ionicons name="location" size={20} color={colors.primary} />
            <Text style={styles.address}>{club.address}, {club.city}</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
          </TouchableOpacity>

          {/* Date Selector */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Select Date</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.dateSelector}
            >
              {dates.map((date, index) => (
                <TouchableOpacity
                  key={date.id}
                  style={[
                    styles.dateChip,
                    selectedDateIndex === index && styles.dateChipActive,
                  ]}
                  onPress={() => handleDateSelect(index)}
                >
                  <Text
                    style={[
                      styles.dateChipText,
                      selectedDateIndex === index && styles.dateChipTextActive,
                    ]}
                  >
                    {date.label}
                  </Text>
                  <Text
                    style={[
                      styles.dateChipDate,
                      selectedDateIndex === index && styles.dateChipDateActive,
                    ]}
                  >
                    {date.date.getDate()}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Duration Picker */}
          {slotDurations.length > 1 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Duration</Text>
              <View style={styles.durationPicker}>
                {slotDurations.map((dur) => (
                  <TouchableOpacity
                    key={dur}
                    style={[
                      styles.durationPill,
                      activeDuration === dur && styles.durationPillActive,
                    ]}
                    onPress={() => handleDurationSelect(dur)}
                  >
                    <Text
                      style={[
                        styles.durationPillText,
                        activeDuration === dur && styles.durationPillTextActive,
                      ]}
                    >
                      {dur} min
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Time Slots - Pre-aggregated from server */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Available Times
            </Text>
            <Text style={styles.sectionSubtitle}>
              {courts.length} court{courts.length !== 1 ? 's' : ''} at this venue
            </Text>

            {slotsLoading ? (
              <View style={styles.slotsLoading}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.slotsLoadingText}>Loading available times...</Text>
              </View>
            ) : slotsError ? (
              <View style={styles.slotsErrorContainer}>
                <Ionicons name="cloud-offline-outline" size={48} color={colors.error} />
                <Text style={styles.slotsErrorText}>{slotsError}</Text>
                <TouchableOpacity style={styles.retryButton} onPress={fetchAvailability}>
                  <Ionicons name="refresh" size={18} color={colors.primary} />
                  <Text style={styles.retryButtonText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : slots.length > 0 ? (
              <View style={styles.timeSlots}>
                {slots.map((slot) => {
                  const isSelected = selectedTimeSlot?.time_label === slot.time_label;

                  return (
                    <TouchableOpacity
                      key={slot.time_label}
                      style={[
                        styles.timeSlot,
                        !slot.is_available && styles.timeSlotUnavailable,
                        isSelected && styles.timeSlotSelected,
                      ]}
                      onPress={() => handleTimeSlotSelect(slot)}
                      disabled={!slot.is_available}
                    >
                      <Text
                        style={[
                          styles.timeSlotText,
                          !slot.is_available && styles.timeSlotTextUnavailable,
                          isSelected && styles.timeSlotTextSelected,
                        ]}
                      >
                        {slot.time_label}
                      </Text>
                      {slot.is_available ? (
                        <Text
                          style={[
                            styles.timeSlotPrice,
                            isSelected && styles.timeSlotPriceSelected,
                          ]}
                        >
                          {slot.min_price != null ? `${formatPrice(slot.min_price)}€` : 'Free'}
                        </Text>
                      ) : (
                        <Text style={styles.timeSlotBooked}>Full</Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View style={styles.noSlots}>
                <Ionicons name="calendar-outline" size={48} color={colors.textTertiary} />
                <Text style={styles.noSlotsText}>No available slots for this date</Text>
                <Text style={styles.noSlotsSubtext}>Try selecting a different date</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.bottomPadding} />
      </ScrollView>

      {/* Bottom Action */}
      <View style={styles.bottomAction}>
        <View style={styles.priceInfo}>
          {selectedTimeSlot ? (
            <>
              {selectedTimeSlot.available_courts > 1 && (
                <Text style={styles.totalLabel}>From </Text>
              )}
              <Text style={styles.totalPrice}>
                {selectedTimeSlot.min_price != null ? `${formatPrice(selectedTimeSlot.min_price)}€` : 'Free'}
              </Text>
              <Text style={styles.totalUnit}>
                /{activeDuration}min
              </Text>
            </>
          ) : (
            <Text style={styles.selectPrompt}>Select a time slot</Text>
          )}
        </View>
        <Button
          title="Book Now"
          onPress={handleBookNow}
          disabled={!selectedTimeSlot}
          style={styles.bookButton}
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  errorText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  imageContainer: {
    height: 250,
    backgroundColor: colors.backgroundTertiary,
  },
  clubImage: {
    width: '100%',
    height: '100%',
  },
  courtCountBadge: {
    position: 'absolute',
    bottom: spacing.md,
    left: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
  },
  courtCountText: {
    ...typography.bodySmall,
    color: colors.textInverse,
    fontWeight: '500',
  },
  content: {
    padding: spacing.lg,
  },
  titleSection: {
    marginBottom: spacing.md,
  },
  title: {
    ...typography.h2,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  tagRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    marginBottom: spacing.lg,
  },
  address: {
    ...typography.body,
    color: colors.text,
    flex: 1,
    marginLeft: spacing.sm,
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  sectionSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  dateSelector: {
    gap: spacing.sm,
  },
  dateChip: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    minWidth: 70,
  },
  dateChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dateChipText: {
    ...typography.caption,
    fontWeight: '500',
    color: colors.textSecondary,
    marginBottom: 2,
  },
  dateChipTextActive: {
    color: colors.textInverse,
  },
  dateChipDate: {
    ...typography.h3,
    color: colors.text,
  },
  dateChipDateActive: {
    color: colors.textInverse,
  },
  durationPicker: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  durationPill: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  durationPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  durationPillText: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  durationPillTextActive: {
    color: colors.textInverse,
  },
  slotsLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  slotsLoadingText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  slotsErrorContainer: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  slotsErrorText: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primaryLight + '20',
    marginTop: spacing.sm,
  },
  retryButtonText: {
    ...typography.body,
    color: colors.primary,
    fontWeight: '600',
  },
  timeSlots: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  timeSlot: {
    width: '23%',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: borderRadius.md,
    backgroundColor: colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  timeSlotUnavailable: {
    backgroundColor: colors.backgroundTertiary,
    borderColor: colors.backgroundTertiary,
  },
  timeSlotSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  timeSlotInfo: {
    alignItems: 'center',
  },
  timeSlotText: {
    ...typography.bodySmall,
    fontWeight: '500',
    color: colors.text,
  },
  timeSlotTextUnavailable: {
    color: colors.textTertiary,
  },
  timeSlotTextSelected: {
    color: colors.textInverse,
  },
  timeSlotPrice: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  timeSlotPriceSelected: {
    color: colors.textInverse,
  },
  timeSlotBooked: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  timeSlotAvailability: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 10,
  },
  timeSlotAvailabilitySelected: {
    color: colors.textInverse,
    opacity: 0.8,
  },
  noSlots: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  noSlotsText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  noSlotsSubtext: {
    ...typography.bodySmall,
    color: colors.textTertiary,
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
  totalLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginRight: spacing.xs,
  },
  totalPrice: {
    ...typography.h2,
    color: colors.text,
  },
  totalUnit: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  selectPrompt: {
    ...typography.body,
    color: colors.textSecondary,
  },
  bookButton: {
    minWidth: 140,
  },
});
