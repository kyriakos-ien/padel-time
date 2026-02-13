import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { validateInvite, acceptInvite, ValidateInviteResponse } from '../api/admin';
import { useAuthStore } from '../store/auth';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Card from '../components/ui/Card';
import { Loader2, AlertCircle, CheckCircle, LogOut } from 'lucide-react';

type Gender = 'MALE' | 'FEMALE';

export default function InviteAcceptPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { setAuth, isAuthenticated, user, logout } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [inviteData, setInviteData] = useState<ValidateInviteResponse | null>(null);

  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    gender: 'MALE' as Gender,
    password: '',
    confirm_password: '',
    phone_number: '',
  });

  useEffect(() => {
    if (!token) {
      setError('Invalid invite link');
      setLoading(false);
      return;
    }

    validateInvite(token)
      .then((data) => {
        setInviteData(data);
        if (!data.valid) {
          if (data.expired) {
            setError('This invite has expired. Please contact PadelTime to get a new one.');
          } else {
            setError('This invite is no longer valid.');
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

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validation
    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    if (formData.password !== formData.confirm_password) {
      setError('Passwords do not match');
      return;
    }

    if (!token) {
      setError('Invalid invite token');
      return;
    }

    setSubmitting(true);

    try {
      const result = await acceptInvite({
        token,
        password: formData.password,
        first_name: formData.first_name,
        last_name: formData.last_name,
        gender: formData.gender,
        phone_number: formData.phone_number || undefined,
      });

      setAuth(
        {
          id: result.user.id,
          email: result.user.email,
          full_name: `${result.user.first_name} ${result.user.last_name}`,
          role: result.user.role as 'CLUB_OWNER',
          created_at: new Date().toISOString(),
        },
        result.token
      );

      // Redirect to home (will redirect to onboarding since no clubs exist)
      navigate('/');
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      setError(error.response?.data?.error?.message || 'Failed to create account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background-secondary flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!inviteData?.valid) {
    return (
      <div className="min-h-screen bg-background-secondary flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <div className="w-16 h-16 bg-error/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-error" />
          </div>
          <h1 className="text-xl font-bold text-text mb-2">Invalid Invite</h1>
          <p className="text-text-secondary mb-6">{error}</p>
          <Button onClick={() => window.location.href = 'mailto:support@padeltime.com'}>
            Contact Support
          </Button>
        </Card>
      </div>
    );
  }

  if (isAuthenticated) {
    return (
      <div className="min-h-screen bg-background-secondary flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <div className="w-16 h-16 bg-warning/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-warning" />
          </div>
          <h1 className="text-xl font-bold text-text mb-2">Already Logged In</h1>
          <p className="text-text-secondary mb-2">
            You're currently signed in as <strong>{user?.email}</strong>.
          </p>
          <p className="text-text-secondary mb-6">
            This invite is for <strong>{inviteData.email}</strong>. Please log out first to accept this invitation.
          </p>
          <div className="flex flex-col gap-3">
            <Button onClick={() => { logout(); }}>
              <LogOut className="w-4 h-4 mr-2" />
              Log Out & Continue
            </Button>
            <Button variant="ghost" onClick={() => navigate('/')}>
              Go to Dashboard
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background-secondary flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-primary">Welcome to PadelTime!</h1>
          <p className="text-text-secondary mt-2">
            You've been invited to set up your club on PadelTime.
          </p>
          <p className="text-text-tertiary text-sm">
            Complete the form below to create your account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="First Name"
              value={formData.first_name}
              onChange={(e) => handleChange('first_name', e.target.value)}
              placeholder="John"
              required
            />
            <Input
              label="Last Name"
              value={formData.last_name}
              onChange={(e) => handleChange('last_name', e.target.value)}
              placeholder="Doe"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">
              Gender <span className="text-error ml-0.5">*</span>
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="gender"
                  value="MALE"
                  checked={formData.gender === 'MALE'}
                  onChange={(e) => handleChange('gender', e.target.value)}
                  className="w-4 h-4 text-primary"
                />
                <span className="text-text">Male</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="gender"
                  value="FEMALE"
                  checked={formData.gender === 'FEMALE'}
                  onChange={(e) => handleChange('gender', e.target.value)}
                  className="w-4 h-4 text-primary"
                />
                <span className="text-text">Female</span>
              </label>
            </div>
          </div>

          <Input
            label="Phone Number (optional)"
            value={formData.phone_number}
            onChange={(e) => handleChange('phone_number', e.target.value)}
            placeholder="+30 6912345678"
          />

          <div className="border-t border-border pt-4 mt-4">
            <p className="text-sm text-text-secondary mb-4">
              Your account email: <strong>{inviteData.email}</strong>
            </p>

            <Input
              label="Create Password"
              type="password"
              value={formData.password}
              onChange={(e) => handleChange('password', e.target.value)}
              placeholder="Minimum 8 characters"
              required
            />

            <div className="mt-4">
              <Input
                label="Confirm Password"
                type="password"
                value={formData.confirm_password}
                onChange={(e) => handleChange('confirm_password', e.target.value)}
                placeholder="Re-enter your password"
                required
              />
            </div>
          </div>

          {error && (
            <div className="p-3 bg-error/10 border border-error/20 rounded-md">
              <p className="text-sm text-error">{error}</p>
            </div>
          )}

          <Button type="submit" className="w-full" loading={submitting}>
            Create Account & Continue Setup
          </Button>
        </form>

        <p className="text-xs text-text-tertiary text-center mt-6">
          By creating an account, you agree to PadelTime's Terms of Service and Privacy Policy.
        </p>
      </Card>
    </div>
  );
}
