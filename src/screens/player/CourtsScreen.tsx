import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Card, Input, Badge } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { discoveryApi } from '../../services/api/discovery';
import { Club } from '../../services/api/types';

interface CourtsScreenProps {
  navigation: any;
}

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
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const dates = useMemo(() => getNextSevenDays(), []);

  const fetchClubs = useCallback(async () => {
    try {
      // Use default location (Athens center)
      const lat = 37.9838;
      const lng = 23.7275;

      const nearbyClubs = await discoveryApi.getNearbyClubs({ lat, lng, radius_km: 50 });
      setClubs(nearbyClubs);
    } catch (error) {
      console.error('Failed to fetch clubs:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchClubs();
  }, [fetchClubs]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchClubs();
  }, [fetchClubs]);

  // Filter clubs by search query
  const filteredClubs = useMemo(() => {
    if (!searchQuery.trim()) return clubs;
    const query = searchQuery.toLowerCase();
    return clubs.filter(
      (club: Club) =>
        club.name.toLowerCase().includes(query) ||
        club.city.toLowerCase().includes(query) ||
        club.address.toLowerCase().includes(query)
    );
  }, [clubs, searchQuery]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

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
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        <Text style={styles.resultsCount}>{filteredClubs.length} courts found</Text>

        {filteredClubs.length > 0 ? (
          filteredClubs.map((club) => (
            <Card
              key={club.id}
              style={styles.courtCard}
              onPress={() => navigation.navigate('CourtDetail', { clubId: club.id })}
            >
              {/* Court Image Placeholder */}
              <View style={styles.courtImage}>
                <Ionicons name="tennisball" size={40} color={colors.textTertiary} />
              </View>

              <View style={styles.courtContent}>
                <View style={styles.courtHeader}>
                  <View style={styles.courtInfo}>
                    <Text style={styles.courtName}>{club.name}</Text>
                    <View style={styles.courtLocation}>
                      <Ionicons
                        name="location-outline"
                        size={14}
                        color={colors.textSecondary}
                      />
                      <Text style={styles.courtAddress} numberOfLines={1}>
                        {club.distance_km !== undefined ? `${club.distance_km.toFixed(1)} km - ` : ''}
                        {club.address}, {club.city}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.amenities}>
                  <Badge
                    label={club.city}
                    variant="default"
                    size="small"
                  />
                  <Badge
                    label={club.country}
                    variant="default"
                    size="small"
                  />
                </View>

                <View style={styles.courtFooter}>
                  <View style={styles.availability}>
                    <Ionicons
                      name="time-outline"
                      size={14}
                      color={club.is_active ? colors.secondary : colors.textTertiary}
                    />
                    <Text
                      style={[
                        styles.availabilityText,
                        club.is_active && styles.availableText,
                      ]}
                    >
                      {club.is_active ? 'Available' : 'Unavailable'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.viewButton}
                    onPress={() => navigation.navigate('CourtDetail', { clubId: club.id })}
                  >
                    <Text style={styles.viewButtonText}>View Courts</Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              </View>
            </Card>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="tennisball-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyStateTitle}>No courts found</Text>
            <Text style={styles.emptyStateText}>
              {searchQuery ? 'Try a different search term' : 'No courts available in your area'}
            </Text>
          </View>
        )}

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
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
    marginTop: spacing.md,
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
  viewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  viewButtonText: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: '600',
  },
  emptyState: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  emptyStateTitle: {
    ...typography.h3,
    color: colors.text,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  emptyStateText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
