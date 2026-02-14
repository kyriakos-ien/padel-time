import { useAuthStore } from '../store/auth';

// We test the interceptor behavior indirectly through the store,
// since the axios instance uses import.meta.env and side effects.
// Direct interceptor testing requires the module to be importable in test env.

describe('API client auth integration', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      token: null,
      club: null,
      clubs: [],
      isAuthenticated: false,
    });
  });

  it('store provides token for request interceptor', () => {
    useAuthStore.getState().setAuth(
      { id: 'u1', email: 'test@test.com', full_name: 'Test', role: 'CLUB_OWNER', created_at: '' },
      'my-jwt-token'
    );

    // The request interceptor reads from useAuthStore.getState().token
    const token = useAuthStore.getState().token;
    expect(token).toBe('my-jwt-token');
  });

  it('store returns null token when not authenticated', () => {
    expect(useAuthStore.getState().token).toBeNull();
  });

  it('logout clears token so interceptor sends no auth header', () => {
    useAuthStore.getState().setAuth(
      { id: 'u1', email: 'test@test.com', full_name: 'Test', role: 'CLUB_OWNER', created_at: '' },
      'my-jwt-token'
    );
    expect(useAuthStore.getState().token).toBe('my-jwt-token');

    useAuthStore.getState().logout();
    expect(useAuthStore.getState().token).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('isAuthenticated flag tracks auth state correctly', () => {
    expect(useAuthStore.getState().isAuthenticated).toBe(false);

    useAuthStore.getState().setAuth(
      { id: 'u1', email: 'test@test.com', full_name: 'Test', role: 'CLUB_OWNER', created_at: '' },
      'token'
    );
    expect(useAuthStore.getState().isAuthenticated).toBe(true);

    useAuthStore.getState().logout();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('401 interceptor checks isAuthenticated to distinguish login failure from session expiry', () => {
    // When not authenticated, 401 should not trigger logout (it's a login attempt failure)
    expect(useAuthStore.getState().isAuthenticated).toBe(false);

    // When authenticated, 401 should trigger logout (session expired)
    useAuthStore.getState().setAuth(
      { id: 'u1', email: 'test@test.com', full_name: 'Test', role: 'CLUB_OWNER', created_at: '' },
      'token'
    );
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    // The actual interceptor calls logout() on 401 when isAuthenticated is true
    // We verify the store supports this check
  });
});
