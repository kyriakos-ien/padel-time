import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, CheckCircle, XCircle, Users, AlertTriangle } from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Card from '../components/ui/Card';
import { useAuthStore } from '../store/auth';
import { validateStaffInvite, acceptStaffInvite } from '../api/staff';
import { getPasswordStrength } from '../utils/validation';
import type { StaffInviteValidation } from '../types';

export default function StaffInviteAcceptPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { setAuth, isAuthenticated, user } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [inviteData, setInviteData] = useState<StaffInviteValidation | null>(null);
  const [error, setError] = useState('');

  // Form state for new users
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    password: '',
    confirm_password: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [joinedClub, setJoinedClub] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Invalid invite link');
      setLoading(false);
      return;
    }

    validateStaffInvite(token)
      .then((data) => {
        setInviteData(data);
        if (!data.valid) {
          if (data.expired) {
            setError('This invite has expired. Please ask for a new invite link.');
          } else {
            setError('This invite is no longer valid. It may have already been used.');
          }
        }
      })
      .catch(() => {
        setError('Failed to validate invite. Please try again.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // If user is already authenticated, just accept the invite
    if (isAuthenticated) {
      setSubmitting(true);
      try {
        const result = await acceptStaffInvite({ token: token! });
        setJoinedClub(result.club);
        setSuccess(true);
      } catch (err: any) {
        setError(err.response?.data?.error?.message || 'Failed to accept invite');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Validate form for new users
    if (!formData.first_name.trim() || !formData.last_name.trim()) {
      setError('Please enter your first and last name');
      return;
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    if (formData.password !== formData.confirm_password) {
      setError('Passwords do not match');
      return;
    }

    setSubmitting(true);

    try {
      const result = await acceptStaffInvite({
        token: token!,
        password: formData.password,
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
      });

      // Store auth state
      setAuth(result.user, result.token);
      setJoinedClub(result.club);
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to create account');
    } finally {
      setSubmitting(false);
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  // Error state
  if (error && !inviteData?.valid) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full text-center">
          <div className="w-16 h-16 bg-error/10 rounded-full flex items-center justify-center mx-auto mb-6">
            {inviteData?.expired ? (
              <AlertTriangle className="w-8 h-8 text-error" />
            ) : (
              <XCircle className="w-8 h-8 text-error" />
            )}
          </div>
          <h1 className="text-xl font-bold text-text mb-2">
            {inviteData?.expired ? 'Invite Expired' : 'Invalid Invite'}
          </h1>
          <p className="text-text-secondary mb-6">{error}</p>
          {inviteData?.club && (
            <p className="text-sm text-text-tertiary mb-4">
              Club: {inviteData.club.name}, {inviteData.club.city}
            </p>
          )}
          <Button onClick={() => navigate('/login')} variant="outline">
            Go to Login
          </Button>
        </Card>
      </div>
    );
  }

  // Success state
  if (success && joinedClub) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full text-center">
          <div className="w-16 h-16 bg-secondary/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-8 h-8 text-secondary" />
          </div>
          <h1 className="text-xl font-bold text-text mb-2">Welcome to the Team!</h1>
          <p className="text-text-secondary mb-6">
            You now have staff access to <strong>{joinedClub.name}</strong>. You can help manage
            bookings, set pricing, and configure operating hours.
          </p>
          <Button onClick={() => navigate('/')} className="w-full">
            Go to Dashboard
          </Button>
        </Card>
      </div>
    );
  }

  // If user is already logged in, show simple accept UI
  if (isAuthenticated && user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <Users className="w-8 h-8 text-primary" />
          </div>

          <h1 className="text-xl font-bold text-text text-center mb-2">
            Join as Staff
          </h1>

          <p className="text-text-secondary text-center mb-6">
            You've been invited to join <strong>{inviteData?.club?.name}</strong> as a staff
            member.
          </p>

          <div className="bg-background-secondary rounded-lg p-4 mb-6">
            <p className="text-sm text-text-secondary">Logged in as:</p>
            <p className="font-medium text-text">{user.email}</p>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-error/10 text-error text-sm rounded-lg">
              {error}
            </div>
          )}

          <div className="space-y-3">
            <Button onClick={handleSubmit} loading={submitting} className="w-full">
              Accept Invite
            </Button>
            <Button variant="ghost" onClick={() => navigate('/')} className="w-full">
              Cancel
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // New user registration form
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <Card className="max-w-md w-full">
        <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
          <Users className="w-8 h-8 text-primary" />
        </div>

        <h1 className="text-xl font-bold text-text text-center mb-2">
          Join {inviteData?.club?.name}
        </h1>

        <p className="text-text-secondary text-center mb-6">
          Create your account to join as a staff member.
        </p>

        <div className="bg-background-secondary rounded-lg p-4 mb-6">
          <p className="text-sm text-text-secondary">Invited as:</p>
          <p className="font-medium text-text">{inviteData?.invited_email}</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-error/10 text-error text-sm rounded-lg">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="First Name"
              value={formData.first_name}
              onChange={(e) => setFormData((prev) => ({ ...prev, first_name: e.target.value }))}
              placeholder="John"
              required
            />
            <Input
              label="Last Name"
              value={formData.last_name}
              onChange={(e) => setFormData((prev) => ({ ...prev, last_name: e.target.value }))}
              placeholder="Doe"
              required
            />
          </div>

          <div>
            <Input
              label="Password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData((prev) => ({ ...prev, password: e.target.value }))}
              placeholder="At least 8 characters"
              required
            />
            {formData.password && (() => {
              const strength = getPasswordStrength(formData.password);
              return strength.score > 0 ? (
                <div className="mt-2">
                  <div className="flex gap-1 mb-1">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className={`h-1.5 flex-1 rounded-full transition-colors ${
                          i <= strength.score ? strength.color : 'bg-gray-200'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-text-secondary">{strength.label}</p>
                </div>
              ) : null;
            })()}
          </div>

          <Input
            label="Confirm Password"
            type="password"
            value={formData.confirm_password}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, confirm_password: e.target.value }))
            }
            placeholder="Confirm your password"
            required
          />

          <Button type="submit" loading={submitting} className="w-full">
            Create Account & Join
          </Button>
        </form>

        <p className="text-center text-sm text-text-secondary mt-4">
          Already have an account?{' '}
          <button
            onClick={() => navigate('/login')}
            className="text-primary hover:text-primary-dark"
          >
            Log in
          </button>
        </p>
      </Card>
    </div>
  );
}
