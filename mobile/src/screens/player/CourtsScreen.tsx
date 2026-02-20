import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
  Image,
} from 'react-native';

// Padel court images for display
const PADEL_COURT_IMAGES = [
  'https://dynamic-media-cdn.tripadvisor.com/media/photo-o/28/0e/dc/10/padel-courts.jpg?w=900&h=500&s=1',
  'https://cdn.prod.website-files.com/639778ab6f2e51ed2139df9a/67a332d3e877fbf6f80399c1_6602c529afcd4a8bc0f24bd4_club-de-padel-comprar-pistas-mejorset.webp',
  'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQSwB1MedNsh4NjgZ8s13EONynmzShnTw75lQ&s',
];
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import MapView, { Marker, Callout, PROVIDER_DEFAULT } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { Card, Input, Badge } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { discoveryApi } from '../../services/api/discovery';
import { Club } from '../../services/api/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type ViewMode = 'list' | 'map';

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

// Generate next 14 days
const getNextSevenDays = () => {
  const days = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today = new Date();

  for (let i = 0; i < 14; i++) {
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

// Default coordinates (Athens center) as fallback
const DEFAULT_LAT = 37.9838;
const DEFAULT_LNG = 23.7275;

export const CourtsScreen: React.FC<CourtsScreenProps> = ({ navigation }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDateId, setSelectedDateId] = useState(0);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const mapRef = useRef<MapView>(null);

  const dates = useMemo(() => getNextSevenDays(), []);

  const fetchClubs = useCallback(async () => {
    try {
      setError(null);
      const allClubs = await discoveryApi.getAllClubs();
      setClubs(allClubs);
    } catch (err) {
      console.error('Failed to fetch clubs:', err);
      setError('Failed to load courts. Pull down to retry.');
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

  if (error && clubs.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Find Courts</Text>
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color={colors.textTertiary} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => { setLoading(true); fetchClubs(); }}>
            <Ionicons name="refresh" size={18} color={colors.primary} />
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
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

      {/* Search and View Toggle */}
      <View style={styles.searchContainer}>
        <View style={styles.searchRow}>
          <View style={styles.searchInputWrapper}>
            <Input
              placeholder="Search by name or location..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              leftIcon={
                <Ionicons name="search" size={20} color={colors.textTertiary} />
              }
              containerStyle={styles.searchInput}
            />
          </View>
          <View style={styles.viewToggle}>
            <TouchableOpacity
              style={[styles.viewToggleButton, viewMode === 'list' && styles.viewToggleButtonActive]}
              onPress={() => setViewMode('list')}
            >
              <Ionicons
                name="list"
                size={20}
                color={viewMode === 'list' ? colors.textInverse : colors.textSecondary}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.viewToggleButton, viewMode === 'map' && styles.viewToggleButtonActive]}
              onPress={() => setViewMode('map')}
            >
              <Ionicons
                name="map"
                size={20}
                color={viewMode === 'map' ? colors.textInverse : colors.textSecondary}
              />
            </TouchableOpacity>
          </View>
        </View>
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

      {/* Content - List View */}
      {viewMode === 'list' ? (
        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
        >
          <Text style={styles.resultsCount}>{filteredClubs.length} courts found</Text>

          {filteredClubs.length > 0 ? (
            filteredClubs.map((club, index) => (
              <Card
                key={club.id}
                style={styles.courtCard}
                onPress={() => navigation.navigate('CourtDetail', { clubId: club.id, selectedDateIndex: selectedDateId })}
              >
                {/* Court Image */}
                <Image
                  source={{ uri: PADEL_COURT_IMAGES[index % PADEL_COURT_IMAGES.length] }}
                  style={styles.courtImage}
                  resizeMode="cover"
                />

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
                      onPress={() => navigation.navigate('CourtDetail', { clubId: club.id, selectedDateIndex: selectedDateId })}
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
              <Ionicons name="tennisball-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.emptyStateTitle}>No courts found</Text>
              <Text style={styles.emptyStateText}>
                {searchQuery ? 'Try a different search term' : 'No courts available in your area'}
              </Text>
            </View>
          )}

          <View style={styles.bottomPadding} />
        </ScrollView>
      ) : (
        /* Content - Map View */
        <View style={styles.mapContainer}>
          <MapView
            ref={mapRef}
            style={styles.map}
            provider={PROVIDER_DEFAULT}
            initialRegion={{
              latitude: DEFAULT_LAT,
              longitude: DEFAULT_LNG,
              latitudeDelta: 0.15,
              longitudeDelta: 0.15,
            }}
            showsUserLocation
            showsMyLocationButton
          >
            {filteredClubs.map((club) => {
              // Use club's lat/lng if available, otherwise skip
              if (!club.lat || !club.lng) return null;

              return (
                <Marker
                  key={club.id}
                  coordinate={{ latitude: club.lat, longitude: club.lng }}
                  onPress={() => setSelectedClubId(club.id)}
                >
                  <View style={[
                    styles.markerContainer,
                    selectedClubId === club.id && styles.markerContainerSelected
                  ]}>
                    <Ionicons
                      name="tennisball"
                      size={20}
                      color={selectedClubId === club.id ? colors.textInverse : colors.primary}
                    />
                  </View>
                  <Callout
                    tooltip
                    onPress={() => navigation.navigate('CourtDetail', { clubId: club.id, selectedDateIndex: selectedDateId })}
                  >
                    <View style={styles.calloutContainer}>
                      <Text style={styles.calloutTitle}>{club.name}</Text>
                      <Text style={styles.calloutAddress} numberOfLines={1}>
                        {club.address}, {club.city}
                      </Text>
                      <View style={styles.calloutFooter}>
                        <View style={styles.calloutAvailability}>
                          <View style={[
                            styles.calloutDot,
                            { backgroundColor: club.is_active ? colors.secondary : colors.textTertiary }
                          ]} />
                          <Text style={styles.calloutAvailabilityText}>
                            {club.is_active ? 'Available' : 'Unavailable'}
                          </Text>
                        </View>
                        <Text style={styles.calloutAction}>Tap to view</Text>
                      </View>
                    </View>
                  </Callout>
                </Marker>
              );
            })}
          </MapView>

          {/* Selected Club Card Overlay */}
          {selectedClubId && (
            <View style={styles.selectedClubOverlay}>
              {(() => {
                const club = filteredClubs.find(c => c.id === selectedClubId);
                if (!club) return null;
                return (
                  <Card
                    style={styles.selectedClubCard}
                    onPress={() => navigation.navigate('CourtDetail', { clubId: club.id, selectedDateIndex: selectedDateId })}
                  >
                    <View style={styles.selectedClubContent}>
                      <View style={styles.selectedClubInfo}>
                        <Text style={styles.selectedClubName}>{club.name}</Text>
                        <Text style={styles.selectedClubAddress} numberOfLines={1}>
                          {club.address}, {club.city}
                        </Text>
                        <View style={styles.selectedClubMeta}>
                          <View style={[
                            styles.calloutDot,
                            { backgroundColor: club.is_active ? colors.secondary : colors.textTertiary }
                          ]} />
                          <Text style={[
                            styles.selectedClubAvailability,
                            club.is_active && { color: colors.secondary }
                          ]}>
                            {club.is_active ? 'Available' : 'Unavailable'}
                          </Text>
                          {club.distance_km !== undefined && (
                            <Text style={styles.selectedClubDistance}>
                              {' '}· {club.distance_km.toFixed(1)} km away
                            </Text>
                          )}
                        </View>
                      </View>
                      <TouchableOpacity
                        style={styles.selectedClubButton}
                        onPress={() => navigation.navigate('CourtDetail', { clubId: club.id, selectedDateIndex: selectedDateId })}
                      >
                        <Ionicons name="chevron-forward" size={24} color={colors.primary} />
                      </TouchableOpacity>
                    </View>
                  </Card>
                );
              })()}
              <TouchableOpacity
                style={styles.closeSelectedClub}
                onPress={() => setSelectedClubId(null)}
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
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
  retryText: {
    ...typography.body,
    color: colors.primary,
    fontWeight: '600',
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchInputWrapper: {
    flex: 1,
  },
  searchInput: {
    marginBottom: 0,
  },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    padding: 4,
  },
  viewToggleButton: {
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  viewToggleButtonActive: {
    backgroundColor: colors.primary,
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
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCircleActive: {
    backgroundColor: colors.primary,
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
    borderWidth: 1,
    borderColor: colors.border,
  },
  courtImage: {
    height: 120,
    backgroundColor: colors.backgroundTertiary,
    width: '100%',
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
  // Map View Styles
  mapContainer: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  markerContainer: {
    backgroundColor: colors.background,
    padding: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 2,
    borderColor: colors.primary,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  markerContainerSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  calloutContainer: {
    backgroundColor: colors.background,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    minWidth: 200,
    maxWidth: 280,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  calloutTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  calloutAddress: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  calloutFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calloutAvailability: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  calloutDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  calloutAvailabilityText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  calloutAction: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '500',
  },
  selectedClubOverlay: {
    position: 'absolute',
    bottom: spacing.lg,
    left: spacing.lg,
    right: spacing.lg,
  },
  selectedClubCard: {
    marginBottom: 0,
  },
  selectedClubContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectedClubInfo: {
    flex: 1,
  },
  selectedClubName: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  selectedClubAddress: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  selectedClubMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectedClubAvailability: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: spacing.xs,
  },
  selectedClubDistance: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  selectedClubButton: {
    padding: spacing.sm,
  },
  closeSelectedClub: {
    position: 'absolute',
    top: -spacing.sm,
    right: -spacing.sm,
    backgroundColor: colors.background,
    borderRadius: borderRadius.full,
    padding: spacing.xs,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
});
