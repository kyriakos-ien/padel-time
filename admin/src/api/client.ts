import axios from 'axios';
import { useAuthStore } from '../store/auth';
import { toast } from '../store/toast';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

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
    return config;
  },
  (error) => Promise.reject(error)
);

// Guard against multiple 401 toasts firing simultaneously
let isLoggingOut = false;

// Response interceptor: Handle 401/403 errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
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
      const message = error.response?.data?.error?.message || 'You do not have permission to perform this action.';
      toast.error(message);
    }

    return Promise.reject(error);
  }
);

export default api;
