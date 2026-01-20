import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { Button, Input } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';

interface LocationSetupScreenProps {
  navigation: any;
}

export const LocationSetupScreen: React.FC<LocationSetupScreenProps> = ({
  navigation,
}) => {
  const { updatePendingSignup, pendingSignup } = useAuth();
  const [location, setLocation] = useState('');
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);

  // Automatically request location when screen loads
  useEffect(() => {
    handleUseCurrentLocation();
  }, []);

  const handleUseCurrentLocation = async () => {
    console.log('=== handleUseCurrentLocation called ===');
    setIsLoadingLocation(true);

    try {
      // Request location permission
      console.log('Requesting permission...');
      const { status } = await Location.requestForegroundPermissionsAsync();
      console.log('Permission status:', status);

      if (status !== 'granted') {
        Alert.alert(
          'Permission Denied',
          'Please enable location permissions in your device settings to use this feature.',
          [{ text: 'OK' }]
        );
        setIsLoadingLocation(false);
        return;
      }

      // Get current position
      console.log('Getting current position...');
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      console.log('Position:', position.coords.latitude, position.coords.longitude);

      // Reverse geocode to get city and country
      console.log('Reverse geocoding...');
      const geocodeResults = await Location.reverseGeocodeAsync({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });

      console.log('Geocode results:', JSON.stringify(geocodeResults, null, 2));

      if (geocodeResults && geocodeResults.length > 0) {
        const geocodeResult = geocodeResults[0];

        // Try multiple fields for city - expo-location returns different fields on different platforms
        const city =
          geocodeResult.city ||
          geocodeResult.subregion ||
          geocodeResult.district ||
          geocodeResult.region ||
          geocodeResult.name;
        const country = geocodeResult.country || geocodeResult.isoCountryCode;

        console.log('Parsed city:', city, 'country:', country);

        if (city && country) {
          setLocation(`${city}, ${country}`);
        } else if (city) {
          setLocation(city);
        } else if (country) {
          setLocation(country);
        } else {
          // Last resort - show what we have
          const fallback = geocodeResult.formattedAddress || geocodeResult.street || geocodeResult.name;
          if (fallback) {
            setLocation(fallback);
          } else {
            Alert.alert(
              'Location Not Found',
              'Could not determine your city. Please enter it manually.',
              [{ text: 'OK' }]
            );
          }
        }
      } else {
        Alert.alert(
          'Location Not Found',
          'Could not determine your location. Please enter it manually.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Location error:', error);
      Alert.alert(
        'Location Error',
        'Failed to get your location. Please try again or enter it manually.',
        [{ text: 'OK' }]
      );
    } finally {
      console.log('=== handleUseCurrentLocation finished ===');
      setIsLoadingLocation(false);
    }
  };

  const handleContinue = () => {
    // Store location in pending signup data (will be saved after account creation)
    if (pendingSignup && location) {
      updatePendingSignup({ location });
    }

    navigation.navigate('PhoneVerification');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: '75%' }]} />
          </View>
        </View>
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>Where do you play?</Text>
        <Text style={styles.subtitle}>
          We'll show you nearby courts and players
        </Text>

        <TouchableOpacity
          style={styles.locationButton}
          onPress={handleUseCurrentLocation}
          activeOpacity={0.7}
          disabled={isLoadingLocation}
        >
          <View style={styles.locationIcon}>
            {isLoadingLocation ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="navigate" size={24} color={colors.primary} />
            )}
          </View>
          <View style={styles.locationText}>
            <Text style={styles.locationTitle}>
              {isLoadingLocation ? 'Getting location...' : 'Use current location'}
            </Text>
            <Text style={styles.locationDescription}>
              {isLoadingLocation ? 'Please wait' : 'Automatically detect your location'}
            </Text>
          </View>
          {!isLoadingLocation && (
            <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
          )}
        </TouchableOpacity>

        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.dividerLine} />
        </View>

        <Input
          label="Enter your city"
          placeholder="e.g., Barcelona, Madrid, Athens"
          value={location}
          onChangeText={setLocation}
          leftIcon={
            <Ionicons name="location-outline" size={20} color={colors.textTertiary} />
          }
        />

        <View style={styles.suggestionsContainer}>
          <Text style={styles.suggestionsTitle}>Popular cities</Text>
          <View style={styles.suggestions}>
            {['Barcelona', 'Madrid', 'Athens', 'Lisbon'].map((city) => (
              <TouchableOpacity
                key={city}
                style={styles.suggestionChip}
                onPress={() => setLocation(city)}
              >
                <Text style={styles.suggestionText}>{city}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      <View style={styles.footer}>
        <Button
          title="Continue"
          onPress={handleContinue}
          size="large"
          style={styles.button}
          disabled={!location}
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
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressContainer: {
    flex: 1,
    marginLeft: spacing.md,
    marginRight: spacing.xl + spacing.md,
  },
  progressBar: {
    height: 4,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: 2,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  title: {
    ...typography.h2,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
  },
  locationIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryLight + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  locationText: {
    flex: 1,
  },
  locationTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  locationDescription: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    ...typography.bodySmall,
    color: colors.textTertiary,
    marginHorizontal: spacing.md,
  },
  suggestionsContainer: {
    marginTop: spacing.md,
  },
  suggestionsTitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  suggestionChip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  suggestionText: {
    ...typography.bodySmall,
    color: colors.text,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  button: {
    width: '100%',
  },
});
