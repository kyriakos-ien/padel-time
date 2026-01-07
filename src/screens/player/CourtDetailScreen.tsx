import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Badge } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface CourtDetailScreenProps {
  navigation: any;
  route: any;
}

// Mock data
const courtData = {
  id: '1',
  name: 'Padel Club Barcelona',
  address: '123 Sports Avenue, Barcelona',
  rating: 4.8,
  reviewCount: 245,
  pricePerHour: 24,
  description:
    'Premium padel facility with 6 indoor courts, professional lighting, and top-quality surfaces. Perfect for players of all levels.',
  isIndoor: true,
  amenities: [
    { icon: 'car', label: 'Free Parking' },
    { icon: 'water', label: 'Showers' },
    { icon: 'bag', label: 'Pro Shop' },
    { icon: 'cafe', label: 'Cafe' },
    { icon: 'wifi', label: 'Free WiFi' },
    { icon: 'fitness', label: 'Gym Access' },
  ],
  openingHours: 'Mon-Sun: 7:00 AM - 11:00 PM',
  phone: '+34 123 456 789',
};

const timeSlots = [
  { time: '09:00', available: false },
  { time: '10:00', available: true, price: 24 },
  { time: '11:00', available: true, price: 24 },
  { time: '12:00', available: true, price: 20 },
  { time: '13:00', available: true, price: 20 },
  { time: '14:00', available: false },
  { time: '15:00', available: true, price: 24 },
  { time: '16:00', available: true, price: 28 },
  { time: '17:00', available: true, price: 28 },
  { time: '18:00', available: false },
  { time: '19:00', available: true, price: 28 },
  { time: '20:00', available: true, price: 28 },
];

export const CourtDetailScreen: React.FC<CourtDetailScreenProps> = ({
  navigation,
}) => {
  const [selectedDate, setSelectedDate] = useState('Today');
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  const dates = ['Today', 'Tomorrow', 'Wed', 'Thu', 'Fri'];

  const selectedSlot = timeSlots.find((slot) => slot.time === selectedTime);

  const handleBookNow = () => {
    if (selectedSlot) {
      navigation.navigate('CreateGame', {
        courtName: courtData.name,
        date: selectedDate,
        time: selectedTime,
        price: selectedSlot.price,
      });
    }
  };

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

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Image */}
        <View style={styles.imageContainer}>
          <View style={styles.imagePlaceholder}>
            <Ionicons name="tennisball" size={64} color={colors.textTertiary} />
          </View>
          {courtData.isIndoor && (
            <View style={styles.indoorBadge}>
              <Ionicons name="home" size={14} color={colors.textInverse} />
              <Text style={styles.indoorBadgeText}>Indoor</Text>
            </View>
          )}
        </View>

        <View style={styles.content}>
          {/* Title & Rating */}
          <View style={styles.titleSection}>
            <Text style={styles.title}>{courtData.name}</Text>
            <View style={styles.ratingRow}>
              <View style={styles.rating}>
                <Ionicons name="star" size={18} color="#FBBF24" />
                <Text style={styles.ratingText}>{courtData.rating}</Text>
                <Text style={styles.reviewCount}>
                  ({courtData.reviewCount} reviews)
                </Text>
              </View>
            </View>
          </View>

          {/* Location */}
          <TouchableOpacity style={styles.locationRow}>
            <Ionicons name="location" size={20} color={colors.primary} />
            <Text style={styles.address}>{courtData.address}</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
          </TouchableOpacity>

          {/* Description */}
          <Text style={styles.description}>{courtData.description}</Text>

          {/* Amenities */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Amenities</Text>
            <View style={styles.amenitiesGrid}>
              {courtData.amenities.map((amenity) => (
                <View key={amenity.label} style={styles.amenityItem}>
                  <Ionicons
                    name={amenity.icon as any}
                    size={20}
                    color={colors.primary}
                  />
                  <Text style={styles.amenityLabel}>{amenity.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Opening Hours */}
          <View style={styles.infoRow}>
            <Ionicons name="time-outline" size={20} color={colors.textSecondary} />
            <Text style={styles.infoText}>{courtData.openingHours}</Text>
          </View>

          {/* Book a Court */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Book a Court</Text>

            {/* Date Selector */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.dateSelector}
            >
              {dates.map((date) => (
                <TouchableOpacity
                  key={date}
                  style={[
                    styles.dateChip,
                    selectedDate === date && styles.dateChipActive,
                  ]}
                  onPress={() => setSelectedDate(date)}
                >
                  <Text
                    style={[
                      styles.dateChipText,
                      selectedDate === date && styles.dateChipTextActive,
                    ]}
                  >
                    {date}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Time Slots */}
            <View style={styles.timeSlots}>
              {timeSlots.map((slot) => (
                <TouchableOpacity
                  key={slot.time}
                  style={[
                    styles.timeSlot,
                    !slot.available && styles.timeSlotUnavailable,
                    selectedTime === slot.time && styles.timeSlotSelected,
                  ]}
                  onPress={() => slot.available && setSelectedTime(slot.time)}
                  disabled={!slot.available}
                >
                  <Text
                    style={[
                      styles.timeSlotText,
                      !slot.available && styles.timeSlotTextUnavailable,
                      selectedTime === slot.time && styles.timeSlotTextSelected,
                    ]}
                  >
                    {slot.time}
                  </Text>
                  {slot.available && (
                    <Text
                      style={[
                        styles.timeSlotPrice,
                        selectedTime === slot.time && styles.timeSlotPriceSelected,
                      ]}
                    >
                      {slot.price}€
                    </Text>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.bottomPadding} />
      </ScrollView>

      {/* Bottom Action */}
      <View style={styles.bottomAction}>
        <View style={styles.priceInfo}>
          {selectedSlot ? (
            <>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalPrice}>{selectedSlot.price}€</Text>
              <Text style={styles.totalUnit}>/hr</Text>
            </>
          ) : (
            <Text style={styles.selectPrompt}>Select a time slot</Text>
          )}
        </View>
        <Button
          title="Book Now"
          onPress={handleBookNow}
          disabled={!selectedTime}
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
  imagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indoorBadge: {
    position: 'absolute',
    bottom: spacing.md,
    left: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.text,
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
  },
  indoorBadgeText: {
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
    marginBottom: spacing.xs,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  reviewCount: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    marginBottom: spacing.md,
  },
  address: {
    ...typography.body,
    color: colors.text,
    flex: 1,
    marginLeft: spacing.sm,
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 24,
    marginBottom: spacing.lg,
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.md,
  },
  amenitiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  amenityItem: {
    width: '30%',
    alignItems: 'center',
    gap: spacing.xs,
  },
  amenityLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  infoText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  dateSelector: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  dateChip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dateChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dateChipText: {
    ...typography.bodySmall,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  dateChipTextActive: {
    color: colors.textInverse,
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
