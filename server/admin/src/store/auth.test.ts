import { useAuthStore, setQueryClientRef } from './auth';
import type { User, Club } from '../types';

const mockUser: User = {
  id: 'user-1',
  email: 'test@example.com',
  full_name: 'Test User',
  role: 'CLUB_OWNER',
  created_at: '2026-01-01T00:00:00Z',
};

const mockClub: Club = {
  id: 'club-1',
  owner_user_id: 'user-1',
  name: 'Test Club',
  description: null,
  address: '123 Street',
  city: 'Athens',
  country: 'GR',
  postal_code: '11111',
  timezone: 'Europe/Athens',
  phone: null,
  email: null,
  website: null,
  facebook_url: null,
  instagram_url: null,
  logo_url: null,
  banner_url: null,
  slot_durations: [90],
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const mockClub2: Club = {
  ...mockClub,
  id: 'club-2',
  name: 'Second Club',
};

describe('useAuthStore', () => {
  beforeEach(() => {
    // Reset store to initial state
    useAuthStore.setState({
      user: null,
      token: null,
      club: null,
      clubs: [],
      isAuthenticated: false,
    });
  });

  it('starts with unauthenticated state', () => {
    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
  });

  it('setAuth sets user, token, and isAuthenticated', () => {
    useAuthStore.getState().setAuth(mockUser, 'jwt-token-123');
    const state = useAuthStore.getState();
    expect(state.user).toEqual(mockUser);
    expect(state.token).toBe('jwt-token-123');
    expect(state.isAuthenticated).toBe(true);
  });

  it('logout clears all state', () => {
    useAuthStore.getState().setAuth(mockUser, 'jwt-token-123');
    useAuthStore.getState().setClub(mockClub);
    useAuthStore.getState().setClubs([mockClub]);

    useAuthStore.getState().logout();
    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(state.club).toBeNull();
    expect(state.clubs).toEqual([]);
    expect(state.isAuthenticated).toBe(false);
  });

  it('switchClub updates the active club', () => {
    useAuthStore.getState().setAuth(mockUser, 'token');
    useAuthStore.getState().setClubs([mockClub, mockClub2]);
    useAuthStore.getState().setClub(mockClub);

    useAuthStore.getState().switchClub(mockClub2);
    expect(useAuthStore.getState().club).toEqual(mockClub2);
  });

  it('switchClub calls queryClient.clear()', () => {
    const mockClear = vi.fn();
    setQueryClientRef({ clear: mockClear });

    useAuthStore.getState().switchClub(mockClub);
    expect(mockClear).toHaveBeenCalled();
  });

  it('logout calls queryClient.clear()', () => {
    const mockClear = vi.fn();
    setQueryClientRef({ clear: mockClear });

    useAuthStore.getState().setAuth(mockUser, 'token');
    useAuthStore.getState().logout();
    expect(mockClear).toHaveBeenCalled();
  });

  it('addClub appends club and sets it as active', () => {
    useAuthStore.getState().setAuth(mockUser, 'token');
    useAuthStore.getState().setClubs([mockClub]);

    useAuthStore.getState().addClub(mockClub2);
    const state = useAuthStore.getState();
    expect(state.clubs).toHaveLength(2);
    expect(state.clubs[1]).toEqual(mockClub2);
    expect(state.club).toEqual(mockClub2);
  });

  it('persists to localStorage under auth-storage key', () => {
    useAuthStore.getState().setAuth(mockUser, 'jwt-token-123');

    const stored = localStorage.getItem('auth-storage');
    expect(stored).toBeTruthy();
    const parsed = JSON.parse(stored!);
    expect(parsed.state.token).toBe('jwt-token-123');
    expect(parsed.state.isAuthenticated).toBe(true);
  });
});
