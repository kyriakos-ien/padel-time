// API Client and utilities
export { default as apiClient, tokenStorage, getErrorMessage } from './client';
export type { ApiError } from './client';

// API Services
export { authApi } from './auth';
export { discoveryApi } from './discovery';
export { bookingsApi } from './bookings';
export { eventsApi } from './events';
export { userApi } from './user';
export { matchResultsApi } from './matchResults';

// Types
export * from './types';

// Convenience re-export of all APIs
import { authApi } from './auth';
import { discoveryApi } from './discovery';
import { bookingsApi } from './bookings';
import { eventsApi } from './events';
import { userApi } from './user';
import { matchResultsApi } from './matchResults';

const api = {
    auth: authApi,
    discovery: discoveryApi,
    bookings: bookingsApi,
    events: eventsApi,
    user: userApi,
    matchResults: matchResultsApi,
};

export default api;
