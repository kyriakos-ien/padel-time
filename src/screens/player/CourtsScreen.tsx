import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Card, Input, Badge } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface CourtsScreenProps {
  navigation: any;
}

// Mock data
const courts = [
  {
    id: '1',
    name: 'Padel Club Barcelona',
    address: '123 Sports Avenue, Barcelona',
    rating: 4.8,
    reviewCount: 245,
    pricePerHour: 24,
    distance: '1.2 km',
    isIndoor: true,
    amenities: ['Parking', 'Showers', 'Pro Shop'],
    availableToday: true,
    nextSlot: '14:00',
  },
  {
    id: '2',
    name: 'Central Padel',
    address: '456 Main Street, Barcelona',
    rating: 4.6,
    reviewCount: 182,
    pricePerHour: 20,
    distance: '2.5 km',
    isIndoor: false,
    amenities: ['Parking', 'Cafe'],
    availableToday: true,
    nextSlot: '16:00',
  },
  {
    id: '3',
    name: 'Sport Center Elite',
    address: '789 Olympic Road, Barcelona',
    rating: 4.9,
    reviewCount: 312,
    pricePerHour: 30,
    distance: '3.8 km',
    isIndoor: true,
    amenities: ['Parking', 'Showers', 'Pro Shop', 'Gym'],
    availableToday: false,
    nextSlot: 'Tomorrow 10:00',
  },
  {
    id: '4',
    name: 'Beach Padel Club',
    address: '321 Coastal Drive, Barcelona',
    rating: 4.4,
    reviewCount: 98,
    pricePerHour: 18,
    distance: '5.1 km',
    isIndoor: false,
    amenities: ['Parking', 'Beach Access'],
    availableToday: true,
    nextSlot: '11:00',
  },
];

// DateBubble component
interface DateBubbleProps {
  dayName: string;
  dayNumber: number;
  isSelected: boolean;
  onPress: () => void;
}

const DateBubble: React.FC<DateBubbleProps> = ({
  dayName,
  dayNumber,
  isSelected,
  onPress,
}) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.92);
  };

  const handlePressOut = () => {
    scale.value = withSpring(1);
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={1}
    >
      <Animated.View
        style={[
          styles.dateBubble,
          isSelected && styles.dateBubbleActive,
          animatedStyle,
        ]}
      >
        <Text
          style={[
            styles.dateDayName,
            isSelected && styles.dateDayNameActive,
          ]}
        >
          {dayName}
        </Text>
        <View style={[styles.dateCircle, isSelected && styles.dateCircleActive]}>
          <Text
            style={[
              styles.dateDayNumber,
              isSelected && styles.dateDayNumberActive,
            ]}
          >
            {dayNumber}
          </Text>
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
};

// Generate next 7 days
const getNextSevenDays = () => {
  const days = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today = new Date();

  for (let i = 0; i < 7; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    days.push({
      id: i,
      dayName: i === 0 ? 'Today' : i === 1 ? 'Tmrw' : dayNames[date.getDay()],
      dayNumber: date.getDate(),
      fullDate: date,
    });
  }
  return days;
};

export const CourtsScreen: React.FC<CourtsScreenProps> = ({ navigation }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDateId, setSelectedDateId] = useState(0);

  const dates = useMemo(() => getNextSevenDays(), []);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Find Courts</Text>
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <Input
          placeholder="Search by name or location..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          leftIcon={
            <Ionicons name="search" size={20} color={colors.textTertiary} />
          }
          rightIcon={
            <TouchableOpacity style={styles.filterIconButton}>
              <Ionicons name="options" size={20} color={colors.primary} />
            </TouchableOpacity>
          }
          containerStyle={styles.searchInput}
        />
      </View>

      {/* Date Selector */}
      <View style={styles.dateSelector}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dateContainer}
        >
          {dates.map((date) => (
            <DateBubble
              key={date.id}
              dayName={date.dayName}
              dayNumber={date.dayNumber}
              isSelected={selectedDateId === date.id}
              onPress={() => setSelectedDateId(date.id)}
            />
          ))}
        </ScrollView>
      </View>

      {/* Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.resultsCount}>{courts.length} courts found</Text>

        {courts.map((court) => (
            <Card
              key={court.id}
              style={styles.courtCard}
              onPress={() => navigation.navigate('CourtDetail', { courtId: court.id })}
            >
              {/* Court Image Placeholder */}
              <View style={styles.courtImage}>
                <Ionicons name="tennisball" size={40} color={colors.textTertiary} />
                {court.isIndoor && (
                  <View style={styles.indoorBadge}>
                    <Ionicons name="home" size={12} color={colors.textInverse} />
                    <Text style={styles.indoorBadgeText}>Indoor</Text>
                  </View>
                )}
              </View>

              <View style={styles.courtContent}>
                <View style={styles.courtHeader}>
                  <View style={styles.courtInfo}>
                    <Text style={styles.courtName}>{court.name}</Text>
                    <View style={styles.courtLocation}>
                      <Ionicons
                        name="location-outline"
                        size={14}
                        color={colors.textSecondary}
                      />
                      <Text style={styles.courtAddress} numberOfLines={1}>
                        {court.distance} - {court.address}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.courtRating}>
                    <Ionicons name="star" size={16} color="#FBBF24" />
                    <Text style={styles.ratingText}>{court.rating}</Text>
                    <Text style={styles.reviewCount}>({court.reviewCount})</Text>
                  </View>
                </View>

                <View style={styles.amenities}>
                  {court.amenities.slice(0, 3).map((amenity) => (
                    <Badge
                      key={amenity}
                      label={amenity}
                      variant="default"
                      size="small"
                    />
                  ))}
                  {court.amenities.length > 3 && (
                    <Badge
                      label={`+${court.amenities.length - 3}`}
                      variant="default"
                      size="small"
                    />
                  )}
                </View>

                <View style={styles.courtFooter}>
                  <View style={styles.availability}>
                    <Ionicons
                      name="time-outline"
                      size={14}
                      color={court.availableToday ? colors.secondary : colors.textTertiary}
                    />
                    <Text
                      style={[
                        styles.availabilityText,
                        court.availableToday && styles.availableText,
                      ]}
                    >
                      {court.availableToday ? `Next: ${court.nextSlot}` : court.nextSlot}
                    </Text>
                  </View>
                  <View style={styles.priceContainer}>
                    <Text style={styles.price}>{court.pricePerHour}€</Text>
                    <Text style={styles.priceUnit}>/hr</Text>
                  </View>
                </View>
              </View>
            </Card>
          ))}

          <View style={styles.bottomPadding} />
      </ScrollView>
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
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: {
    ...typography.h2,
    color: colors.text,
  },
  searchContainer: {
    paddingHorizontal: spacing.lg,
  },
  searchInput: {
    marginBottom: spacing.sm,
  },
  filterIconButton: {
    padding: spacing.xs,
  },
  dateSelector: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  dateContainer: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.xs,
  },
  dateBubble: {
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  dateBubbleActive: {},
  dateDayName: {
    ...typography.caption,
    fontWeight: '500',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  dateDayNameActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  dateCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  dateCircleActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dateDayNumber: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  dateDayNumberActive: {
    color: colors.textInverse,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  resultsCount: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  courtCard: {
    marginBottom: spacing.md,
    padding: 0,
    overflow: 'hidden',
  },
  courtImage: {
    height: 120,
    backgroundColor: colors.backgroundTertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indoorBadge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.text,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
  },
  indoorBadgeText: {
    ...typography.caption,
    color: colors.textInverse,
    fontWeight: '500',
  },
  courtContent: {
    padding: spacing.md,
  },
  courtHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  courtInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  courtName: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  courtLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  courtAddress: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    flex: 1,
  },
  courtRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ratingText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  reviewCount: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  amenities: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  courtFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  availability: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  availabilityText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  availableText: {
    color: colors.secondary,
    fontWeight: '500',
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  price: {
    ...typography.h3,
    color: colors.primary,
  },
  priceUnit: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
