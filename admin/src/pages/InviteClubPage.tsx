import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { inviteClubOwner } from '../api/admin';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Card from '../components/ui/Card';
import { Copy, Check, ArrowLeft, Mail } from 'lucide-react';
import { toast } from '../store/toast';

export default function InviteClubPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<{ invite_url: string; email: string; email_sent: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [email, setEmail] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = await inviteClubOwner({ email });
      setSuccess({
        invite_url: result.invite_url,
        email: result.user.email,
        email_sent: result.email_sent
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
            <h1 className="text-2xl font-bold text-text mb-2">Invite Sent!</h1>
            <p className="text-text-secondary mb-6">
              An invitation has been sent to <strong>{success.email}</strong>.
              {!success.email_sent && (
                <span className="block mt-2 text-warning">
                  Note: Email delivery may have failed. Share the link manually.
                </span>
              )}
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
              and complete the club setup through the onboarding wizard.
            </p>

            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setSuccess(null);
                  setEmail('');
                }}
                className="flex-1"
              >
                Invite Another
              </Button>
              <Button onClick={() => navigate('/admin/clubs')} className="flex-1">
                View Clubs
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background-secondary p-6">
      <div className="max-w-md mx-auto">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-text-secondary hover:text-text mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <Card>
          <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <Mail className="w-6 h-6 text-primary" />
          </div>

          <h1 className="text-2xl font-bold text-text mb-2">Invite Club Owner</h1>
          <p className="text-text-secondary mb-6">
            Enter the email address of the new club owner. They'll receive an invitation
            to set up their account and create their club.
          </p>

          <form onSubmit={handleSubmit} className="space-y-6">
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError('');
              }}
              placeholder="owner@example.com"
              required
            />

            {error && (
              <div className="p-3 bg-error/10 border border-error/20 rounded-md">
                <p className="text-sm text-error">{error}</p>
              </div>
            )}

            <Button type="submit" className="w-full" loading={loading}>
              Send Invitation
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
