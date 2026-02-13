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
import { Club, Court, CourtSlot } from '../../services/api/types';

interface CourtDetailScreenProps {
  navigation: any;
  route: {
    params: {
      clubId: string;
    };
  };
}

// Aggregated time slot - represents a time across all courts
interface AggregatedSlot {
  startAt: string;
  endAt: string;
  timeKey: string; // e.g., "09:00" for grouping
  isAvailable: boolean; // true if ANY court has this slot available
  availableCount: number; // how many courts have this slot available
  totalCourts: number;
  minPrice: number | null; // lowest price among available slots
  maxPrice: number | null;
  // All individual slots at this time (for court selection on CreateGame)
  slots: CourtSlot[];
}

// Generate next 7 days for date selector
const getNextSevenDays = () => {
  const days = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today = new Date();

  for (let i = 0; i < 7; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    days.push({
      id: i,
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : dayNames[date.getDay()],
      date: date,
      dateString: date.toISOString().split('T')[0],
    });
  }
  return days;
};

// Format time from ISO string (e.g., "09:00")
const formatTime = (isoString: string): string => {
  const date = new Date(isoString);
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
};

// Format price from cents to euros
const formatPrice = (cents: number): number => {
  return cents / 100;
};

export const CourtDetailScreen: React.FC<CourtDetailScreenProps> = ({
  navigation,
  route,
}) => {
  const { clubId } = route.params;

  const [club, setClub] = useState<Club | null>(null);
  const [courts, setCourts] = useState<Court[]>([]);
  const [allSlots, setAllSlots] = useState<CourtSlot[]>([]); // All slots from all courts
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [selectedDateIndex, setSelectedDateIndex] = useState(0);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<AggregatedSlot | null>(null);

  const dates = useMemo(() => getNextSevenDays(), []);
  const selectedDate = dates[selectedDateIndex];

  // Aggregate slots by time - a time is available if ANY court has availability
  const aggregatedSlots = useMemo((): AggregatedSlot[] => {
    if (allSlots.length === 0 || courts.length === 0) return [];

    // Group slots by start time
    const slotsByTime = new Map<string, CourtSlot[]>();

    allSlots.forEach(slot => {
      const timeKey = formatTime(slot.start_at);
      const existing = slotsByTime.get(timeKey) || [];
      existing.push(slot);
      slotsByTime.set(timeKey, existing);
    });

    // Convert to aggregated slots
    const aggregated: AggregatedSlot[] = [];

    slotsByTime.forEach((slots, timeKey) => {
      const availableSlots = slots.filter(s => s.status === 'AVAILABLE');
      const availablePrices = availableSlots
        .map(s => s.price_total)
        .filter((p): p is number => p !== undefined && p !== null);

      aggregated.push({
        startAt: slots[0].start_at,
        endAt: slots[0].end_at,
        timeKey,
        isAvailable: availableSlots.length > 0,
        availableCount: availableSlots.length,
        totalCourts: courts.length,
        minPrice: availablePrices.length > 0 ? Math.min(...availablePrices) : null,
        maxPrice: availablePrices.length > 0 ? Math.max(...availablePrices) : null,
        slots,
      });
    });

    // Sort by time
    return aggregated.sort((a, b) =>
      new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
    );
  }, [allSlots, courts]);

  // Fetch club and courts on mount
  const fetchClubData = useCallback(async () => {
    try {
      setError(null);
      const [clubData, courtsData] = await Promise.all([
        discoveryApi.getClub(clubId),
        discoveryApi.getClubCourts(clubId),
      ]);

      setClub(clubData);
      setCourts(courtsData);
    } catch (err) {
      console.error('Failed to fetch club data:', err);
      setError('Failed to load club details');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clubId]);

  // Fetch slots for ALL courts when date changes
  const fetchAllSlots = useCallback(async () => {
    if (courts.length === 0 || !selectedDate) return;

    try {
      setSlotsLoading(true);
      setSlotsError(null);
      setSelectedTimeSlot(null);

      // Get slots for the selected date (full day range)
      const from = new Date(selectedDate.date);
      from.setHours(0, 0, 0, 0);

      const to = new Date(selectedDate.date);
      to.setHours(23, 59, 59, 999);

      // Fetch slots for ALL courts in parallel
      const slotsPromises = courts.map(court =>
        discoveryApi.getCourtSlots(court.id, {
          from: from.toISOString(),
          to: to.toISOString(),
        })
      );

      const slotsResults = await Promise.all(slotsPromises);

      // Flatten all slots into one array
      const allSlotsData = slotsResults.flat();
      setAllSlots(allSlotsData);
    } catch (err) {
      console.error('Failed to fetch slots:', err);
      setAllSlots([]);
      setSlotsError('Failed to load available times. Please try again.');
    } finally {
      setSlotsLoading(false);
    }
  }, [courts, selectedDate]);

  useEffect(() => {
    fetchClubData();
  }, [fetchClubData]);

  useEffect(() => {
    if (courts.length > 0 && selectedDate) {
      fetchAllSlots();
    }
  }, [courts, selectedDate, fetchAllSlots]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchClubData();
  }, [fetchClubData]);

  const handleDateSelect = (index: number) => {
    setSelectedDateIndex(index);
    setSelectedTimeSlot(null);
  };

  const handleTimeSlotSelect = (slot: AggregatedSlot) => {
    if (slot.isAvailable) {
      setSelectedTimeSlot(slot);
    }
  };

  const handleBookNow = () => {
    if (selectedTimeSlot && club) {
      // Pass the time slot info to CreateGame - court will be selected there
      const availableSlots = selectedTimeSlot.slots.filter(s => s.status === 'AVAILABLE');

      navigation.navigate('CreateGame', {
        clubId: club.id,
        clubName: club.name,
        date: selectedDate.label,
        time: selectedTimeSlot.timeKey,
        startAt: selectedTimeSlot.startAt,
        endAt: selectedTimeSlot.endAt,
        // Pass available slots for court selection on CreateGame
        availableSlots: availableSlots.map(slot => ({
          slotId: slot.id,
          courtId: slot.court_id,
          price: slot.price_total ? formatPrice(slot.price_total) : 25,
        })),
        // Pass courts info for display
        courts: courts,
        // Default price (min price of available slots)
        price: selectedTimeSlot.minPrice ? formatPrice(selectedTimeSlot.minPrice) : 25,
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

          {/* Time Slots - Aggregated across all courts */}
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
                <TouchableOpacity style={styles.retryButton} onPress={fetchAllSlots}>
                  <Ionicons name="refresh" size={18} color={colors.primary} />
                  <Text style={styles.retryButtonText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : aggregatedSlots.length > 0 ? (
              <View style={styles.timeSlots}>
                {aggregatedSlots.map((slot) => {
                  const isSelected = selectedTimeSlot?.timeKey === slot.timeKey;
                  const price = slot.minPrice ? formatPrice(slot.minPrice) : 25;

                  return (
                    <TouchableOpacity
                      key={slot.timeKey}
                      style={[
                        styles.timeSlot,
                        !slot.isAvailable && styles.timeSlotUnavailable,
                        isSelected && styles.timeSlotSelected,
                      ]}
                      onPress={() => handleTimeSlotSelect(slot)}
                      disabled={!slot.isAvailable}
                    >
                      <Text
                        style={[
                          styles.timeSlotText,
                          !slot.isAvailable && styles.timeSlotTextUnavailable,
                          isSelected && styles.timeSlotTextSelected,
                        ]}
                      >
                        {slot.timeKey}
                      </Text>
                      {slot.isAvailable ? (
                        <Text
                          style={[
                            styles.timeSlotPrice,
                            isSelected && styles.timeSlotPriceSelected,
                          ]}
                        >
                          {price}€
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
              <Text style={styles.totalLabel}>From</Text>
              <Text style={styles.totalPrice}>
                {selectedTimeSlot.minPrice ? formatPrice(selectedTimeSlot.minPrice) : 25}€
              </Text>
              <Text style={styles.totalUnit}>/90min</Text>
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
