import React, { ReactNode } from 'react';
import { AuthProvider } from './AuthContext';
import { BookingsProvider } from './BookingsContext';
import { EventsProvider } from './EventsContext';
import { UserProvider } from './UserContext';
import { LocationProvider } from './LocationContext';
import { OnboardingProvider } from './OnboardingContext';

interface AppProviderProps {
    children: ReactNode;
}

/**
 * Combined provider that wraps the app with all necessary contexts.
 * Order matters - outer providers can be used by inner ones.
 *
 * Provider order (outside to inside):
 * 1. OnboardingProvider - No dependencies, temporary onboarding state
 * 2. LocationProvider - No dependencies, provides geo data
 * 3. AuthProvider - No dependencies, manages authentication
 * 4. UserProvider - May depend on auth state
 * 5. BookingsProvider - May depend on auth state
 * 6. EventsProvider - May depend on auth state
 */
export function AppProvider({ children }: AppProviderProps) {
    return (
        <OnboardingProvider>
            <LocationProvider>
                <AuthProvider>
                    <UserProvider>
                        <BookingsProvider>
                            <EventsProvider>
                                {children}
                            </EventsProvider>
                        </BookingsProvider>
                    </UserProvider>
                </AuthProvider>
            </LocationProvider>
        </OnboardingProvider>
    );
}

export default AppProvider;
