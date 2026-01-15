import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import * as Location from 'expo-location';

interface LocationCoords {
    latitude: number;
    longitude: number;
}

interface LocationState {
    location: LocationCoords | null;
    address: string | null;
    city: string | null;
    country: string | null;
    isLoading: boolean;
    error: string | null;
    permissionStatus: Location.PermissionStatus | null;
}

interface LocationActions {
    requestPermission: () => Promise<boolean>;
    getCurrentLocation: () => Promise<LocationCoords | null>;
    getAddressFromCoords: (coords: LocationCoords) => Promise<void>;
    setManualLocation: (coords: LocationCoords, address?: string) => void;
    clearError: () => void;
}

interface LocationContextValue extends LocationState, LocationActions {}

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

interface LocationProviderProps {
    children: ReactNode;
}

export function LocationProvider({ children }: LocationProviderProps) {
    const [state, setState] = useState<LocationState>({
        location: null,
        address: null,
        city: null,
        country: null,
        isLoading: false,
        error: null,
        permissionStatus: null,
    });

    // Check permission status on mount
    useEffect(() => {
        checkPermission();
    }, []);

    const checkPermission = async () => {
        try {
            const { status } = await Location.getForegroundPermissionsAsync();
            setState(prev => ({ ...prev, permissionStatus: status }));

            // If already granted, get location
            if (status === Location.PermissionStatus.GRANTED) {
                getCurrentLocation();
            }
        } catch (error) {
            console.error('Error checking location permission:', error);
        }
    };

    const setLoading = (isLoading: boolean) => {
        setState(prev => ({ ...prev, isLoading, error: null }));
    };

    const setError = (error: string) => {
        setState(prev => ({ ...prev, error, isLoading: false }));
    };

    const requestPermission = useCallback(async (): Promise<boolean> => {
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            setState(prev => ({ ...prev, permissionStatus: status }));

            if (status === Location.PermissionStatus.GRANTED) {
                // Automatically get location after permission granted
                getCurrentLocation();
                return true;
            }

            return false;
        } catch (error: any) {
            setError('Failed to request location permission');
            return false;
        }
    }, []);

    const getCurrentLocation = useCallback(async (): Promise<LocationCoords | null> => {
        setLoading(true);
        try {
            const location = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
            });

            const coords: LocationCoords = {
                latitude: location.coords.latitude,
                longitude: location.coords.longitude,
            };

            setState(prev => ({
                ...prev,
                location: coords,
                isLoading: false,
            }));

            // Get address in background
            getAddressFromCoords(coords);

            return coords;
        } catch (error: any) {
            setError('Failed to get current location');
            return null;
        }
    }, []);

    const getAddressFromCoords = useCallback(async (coords: LocationCoords) => {
        try {
            const [result] = await Location.reverseGeocodeAsync({
                latitude: coords.latitude,
                longitude: coords.longitude,
            });

            if (result) {
                const addressParts = [
                    result.street,
                    result.city,
                    result.region,
                    result.country,
                ].filter(Boolean);

                setState(prev => ({
                    ...prev,
                    address: addressParts.join(', '),
                    city: result.city || null,
                    country: result.country || null,
                }));
            }
        } catch (error) {
            console.error('Error getting address:', error);
        }
    }, []);

    const setManualLocation = useCallback((coords: LocationCoords, address?: string) => {
        setState(prev => ({
            ...prev,
            location: coords,
            address: address || prev.address,
        }));
    }, []);

    const clearError = useCallback(() => {
        setState(prev => ({ ...prev, error: null }));
    }, []);

    const value: LocationContextValue = {
        ...state,
        requestPermission,
        getCurrentLocation,
        getAddressFromCoords,
        setManualLocation,
        clearError,
    };

    return (
        <LocationContext.Provider value={value}>
            {children}
        </LocationContext.Provider>
    );
}

export function useLocation() {
    const context = useContext(LocationContext);
    if (context === undefined) {
        throw new Error('useLocation must be used within a LocationProvider');
    }
    return context;
}

export default LocationContext;
