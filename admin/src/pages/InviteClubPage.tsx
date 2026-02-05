import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { inviteClub, InviteClubData } from '../api/admin';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Card from '../components/ui/Card';
import CountrySelect from '../components/ui/CountrySelect';
import { Copy, Check, ArrowLeft, MapPin } from 'lucide-react';
import { toast } from '../store/toast';

const TIMEZONES = [
  { value: 'Europe/Athens', label: 'Athens (GMT+2/+3)' },
  { value: 'Europe/London', label: 'London (GMT+0/+1)' },
  { value: 'Europe/Paris', label: 'Paris (GMT+1/+2)' },
  { value: 'Europe/Madrid', label: 'Madrid (GMT+1/+2)' },
  { value: 'Europe/Rome', label: 'Rome (GMT+1/+2)' },
  { value: 'Europe/Berlin', label: 'Berlin (GMT+1/+2)' },
  { value: 'America/New_York', label: 'New York (GMT-5/-4)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (GMT-8/-7)' },
];

export default function InviteClubPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<{ invite_url: string; club_name: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const [formData, setFormData] = useState<InviteClubData>({
    name: '',
    address: '',
    city: '',
    country: 'GR',
    postal_code: '',
    timezone: 'Europe/Athens',
    latitude: 0,
    longitude: 0,
    invited_email: '',
    courts_count: 2,
    phone: '',
  });

  const handleChange = (field: keyof InviteClubData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError('');
  };

  const handleGetLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setFormData(prev => ({
            ...prev,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          }));
        },
        () => {
          setError('Could not get location. Please enter coordinates manually.');
        }
      );
    } else {
      setError('Geolocation is not supported by your browser.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Validation
    if (!formData.latitude || !formData.longitude) {
      setError('Please set the club location coordinates');
      setLoading(false);
      return;
    }

    try {
      const result = await inviteClub(formData);
      setSuccess({
        invite_url: result.invite_url,
        club_name: result.club.name,
      });
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      setError(error.response?.data?.error?.message || 'Failed to create invite');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = async () => {
    if (success?.invite_url) {
      try {
        await navigator.clipboard.writeText(success.invite_url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        toast.error('Failed to copy link. Please select and copy it manually.');
      }
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-background-secondary p-6">
        <div className="max-w-lg mx-auto">
          <Card className="text-center">
            <div className="w-16 h-16 bg-secondary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Check className="w-8 h-8 text-secondary" />
            </div>
            <h1 className="text-2xl font-bold text-text mb-2">Invite Created!</h1>
            <p className="text-text-secondary mb-6">
              Club <strong>{success.club_name}</strong> has been created.
              Share the link below with the club owner.
            </p>

            <div className="bg-background-secondary rounded-lg p-4 mb-6">
              <p className="text-sm text-text-secondary mb-2">Invite Link:</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-sm text-primary break-all text-left">
                  {success.invite_url}
                </code>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyLink}
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </div>

            <p className="text-sm text-text-tertiary mb-6">
              The link expires in 7 days. The club owner will use this to set their password
              and complete the club setup.
            </p>

            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setSuccess(null);
                  setFormData({
                    name: '',
                    address: '',
                    city: '',
                    country: 'GR',
                    postal_code: '',
                    timezone: 'Europe/Athens',
                    latitude: 0,
                    longitude: 0,
                    invited_email: '',
                    courts_count: 2,
                    phone: '',
                  });
                }}
                className="flex-1"
              >
                Create Another
              </Button>
              <Button onClick={() => navigate('/')} className="flex-1">
                Back to Dashboard
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background-secondary p-6">
      <div className="max-w-2xl mx-auto">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-text-secondary hover:text-text mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <Card>
          <h1 className="text-2xl font-bold text-text mb-2">Invite New Club</h1>
          <p className="text-text-secondary mb-6">
            Create a club entry and generate an invite link for the owner to complete setup.
          </p>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Club Info */}
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-text">Club Information</h2>

              <Input
                label="Club Name"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="e.g., Athens Padel Center"
                required
              />

              <Input
                label="Address"
                value={formData.address}
                onChange={(e) => handleChange('address', e.target.value)}
                placeholder="e.g., 123 Sports Avenue"
                required
              />

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="City"
                  value={formData.city}
                  onChange={(e) => handleChange('city', e.target.value)}
                  placeholder="e.g., Athens"
                  required
                />
                <CountrySelect
                  value={formData.country}
                  onChange={(country) => handleChange('country', country.code)}
                  label="Country"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Postal Code"
                  value={formData.postal_code || ''}
                  onChange={(e) => handleChange('postal_code', e.target.value)}
                  placeholder="e.g., 11527"
                />
                <div>
                  <label className="block text-sm font-medium text-text mb-1">
                    Timezone <span className="text-error ml-0.5">*</span>
                  </label>
                  <select
                    value={formData.timezone}
                    onChange={(e) => handleChange('timezone', e.target.value)}
                    className="w-full px-4 py-2 bg-background-secondary border border-border rounded-md text-text focus:outline-none focus:ring-2 focus:ring-primary"
                    required
                  >
                    {TIMEZONES.map(tz => (
                      <option key={tz.value} value={tz.value}>{tz.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <Input
                label="Phone (optional)"
                value={formData.phone || ''}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="e.g., +30 210 1234567"
              />
            </div>

            {/* Location */}
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-text">Location Coordinates</h2>
              <p className="text-sm text-text-secondary">
                Set the club's coordinates for the map. You can use your current location or enter manually.
              </p>

              <Button
                type="button"
                variant="outline"
                onClick={handleGetLocation}
                className="mb-2"
              >
                <MapPin className="w-4 h-4 mr-2" />
                Use Current Location
              </Button>

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Latitude"
                  type="number"
                  step="any"
                  value={formData.latitude || ''}
                  onChange={(e) => handleChange('latitude', parseFloat(e.target.value) || 0)}
                  placeholder="e.g., 37.9838"
                  required
                />
                <Input
                  label="Longitude"
                  type="number"
                  step="any"
                  value={formData.longitude || ''}
                  onChange={(e) => handleChange('longitude', parseFloat(e.target.value) || 0)}
                  placeholder="e.g., 23.7275"
                  required
                />
              </div>
            </div>

            {/* Owner Info */}
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-text">Owner Information</h2>

              <Input
                label="Owner Email"
                type="email"
                value={formData.invited_email}
                onChange={(e) => handleChange('invited_email', e.target.value)}
                placeholder="owner@example.com"
                required
              />
            </div>

            {/* Initial Setup */}
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-text">Initial Setup</h2>

              <div>
                <label className="block text-sm font-medium text-text mb-1">
                  Number of Courts
                </label>
                <select
                  value={formData.courts_count || 2}
                  onChange={(e) => handleChange('courts_count', parseInt(e.target.value))}
                  className="w-full px-4 py-2 bg-background-secondary border border-border rounded-md text-text focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                    <option key={n} value={n}>{n} court{n > 1 ? 's' : ''}</option>
                  ))}
                </select>
                <p className="text-sm text-text-tertiary mt-1">
                  Placeholder courts will be created. The owner can rename them during setup.
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-error/10 border border-error/20 rounded-md">
                <p className="text-sm text-error">{error}</p>
              </div>
            )}

            <Button type="submit" className="w-full" loading={loading}>
              Create Invite
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
