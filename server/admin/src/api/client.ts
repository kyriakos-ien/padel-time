import axios, { AxiosError } from 'axios';
import { useAuthStore } from '../store/auth';
import { toast } from '../store/toast';
import { captureException, addBreadcrumb } from '../lib/sentry';

// In production, admin is served by the backend (same origin), so use relative URLs.
// In development (Vite dev server on :5173), point to the backend on :3000.
const API_URL = import.meta.env.VITE_API_URL || '';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: Add JWT token from Zustand store
api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Add breadcrumb for debugging
    addBreadcrumb(`${config.method?.toUpperCase()} ${config.url}`, 'http', {
      method: config.method,
      url: config.url,
    });

    return config;
  },
  (error) => Promise.reject(error)
);

// Guard against multiple 401 toasts firing simultaneously
let isLoggingOut = false;

// Response interceptor: Handle 401/403 errors
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const status = error.response?.status;

    if (status === 401 && !isLoggingOut) {
      // Only trigger session-expired logout if the user was authenticated.
      // A 401 on the login endpoint is just invalid credentials — let the
      // calling code handle it via its own catch block.
      const wasAuthenticated = useAuthStore.getState().isAuthenticated;
      if (wasAuthenticated) {
        isLoggingOut = true;
        useAuthStore.getState().logout();
        toast.error('Session expired. Please log in again.');
        setTimeout(() => { isLoggingOut = false; }, 1000);
      }
    }

    if (status === 403) {
      const message = (error.response?.data as any)?.error?.message || 'You do not have permission to perform this action.';
      toast.error(message);
    }

    // Report server errors (5xx) and unexpected errors to Sentry
    // Skip 4xx errors as they're typically user/validation errors
    if (status && status >= 500) {
      captureException(error, {
        url: error.config?.url,
        method: error.config?.method,
        status,
        responseData: error.response?.data,
      });
    } else if (!status && error.message !== 'canceled') {
      // Network errors (no response) - but not canceled requests
      captureException(error, {
        url: error.config?.url,
        method: error.config?.method,
        message: error.message,
      });
    }

    return Promise.reject(error);
  }
);

export default api;
