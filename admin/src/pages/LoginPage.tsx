import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { login, getClubs } from '../api/auth';
import { useAuthStore } from '../store/auth';
import { setUser, setClubContext } from '../lib/sentry';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Card from '../components/ui/Card';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { user, token } = await login(email, password);

      // Set token in store so API client can authenticate the getClubs() call,
      // but don't set auth state yet (that triggers redirect before clubs load)
      useAuthStore.setState({ token });

      // Fetch clubs before triggering auth state to avoid onboarding flash
      // This returns clubs where user is owner OR staff
      const clubs = await getClubs();

      // Check if user has access to any club (as owner or staff), is admin, or is a club owner who needs onboarding
      if (clubs.length === 0 && user.role !== 'ADMIN' && user.role !== 'CLUB_OWNER') {
        useAuthStore.setState({ token: null });
        setError('Access denied. You are not a member of any club.');
        setLoading(false);
        return;
      }

      // Set everything in a single atomic state update to prevent limbo states
      // (e.g., clubs set but no auth, or auth set but no club)
      useAuthStore.setState({
        user,
        token,
        clubs,
        club: clubs.length > 0 ? clubs[0] : null,
        isAuthenticated: true,
      });

      // Set Sentry context (non-critical, after auth is committed)
      setUser({ id: user.id, email: user.email, role: user.role });
      if (clubs.length > 0) {
        setClubContext({ id: clubs[0].id, name: clubs[0].name });
      }

      navigate('/');
    } catch (err: unknown) {
      // Fully reset auth state to prevent any limbo
      useAuthStore.setState({ token: null, user: null, club: null, clubs: [], isAuthenticated: false });
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      setError(error.response?.data?.error?.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background-secondary flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-primary">PadelTime</h1>
          <p className="text-text-secondary mt-2">Admin Panel</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            required
          />

          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            required
          />

          {error && (
            <p className="text-sm text-error text-center">{error}</p>
          )}

          <Button
            type="submit"
            className="w-full"
            loading={loading}
          >
            Sign In
          </Button>
        </form>
      </Card>
    </div>
  );
}
