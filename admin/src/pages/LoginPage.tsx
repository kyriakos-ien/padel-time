import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { login, getClubs } from '../api/auth';
import { useAuthStore } from '../store/auth';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Card from '../components/ui/Card';

export default function LoginPage() {
  const navigate = useNavigate();
  const { setAuth, setClub, setClubs } = useAuthStore();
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

      // Check if user has access to any club (as owner or staff) or is admin
      if (clubs.length === 0 && user.role !== 'ADMIN') {
        useAuthStore.setState({ token: null });
        setError('Access denied. You are not a member of any club.');
        setLoading(false);
        return;
      }

      // Now set everything at once — auth state triggers the redirect
      setClubs(clubs);
      if (clubs.length > 0) {
        setClub(clubs[0]);
      }
      setAuth(user, token);

      navigate('/');
    } catch (err: unknown) {
      // Clean up token to prevent limbo state (token set but no auth)
      useAuthStore.setState({ token: null });
      const error = err as { response?: { data?: { message?: string } } };
      setError(error.response?.data?.message || 'Invalid email or password');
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
