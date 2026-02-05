import { useState, useEffect } from 'react';
import { UserPlus, Trash2, RefreshCw, Copy, Check, Mail, Clock, Users } from 'lucide-react';
import Header from '../components/layout/Header';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import { useAuthStore } from '../store/auth';
import { toast } from '../store/toast';
import {
  getStaff,
  removeStaff,
  getStaffInvites,
  createStaffInvite,
  cancelStaffInvite,
  resendStaffInvite,
} from '../api/staff';
import { isValidEmail } from '../utils/validation';
import type { ClubStaff, StaffInvite } from '../types';

export default function StaffPage() {
  const { club } = useAuthStore();
  const [staff, setStaff] = useState<ClubStaff[]>([]);
  const [invites, setInvites] = useState<StaffInvite[]>([]);
  const [loading, setLoading] = useState(true);

  // Invite modal state
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState('');

  // Remove confirmation state
  const [removeModalOpen, setRemoveModalOpen] = useState(false);
  const [staffToRemove, setStaffToRemove] = useState<ClubStaff | null>(null);
  const [removing, setRemoving] = useState(false);

  // Resend/cancel state
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (club) {
      loadData();
    }
  }, [club]);

  const loadData = async () => {
    if (!club) return;
    setLoading(true);

    try {
      const [staffData, invitesData] = await Promise.all([
        getStaff(club.id),
        getStaffInvites(club.id),
      ]);
      setStaff(staffData);
      setInvites(invitesData);
    } catch {
      toast.error('Failed to load staff data');
    } finally {
      setLoading(false);
    }
  };

  const handleInvite = async () => {
    if (!club || !inviteEmail.trim()) return;

    if (!isValidEmail(inviteEmail)) {
      setInviteError('Please enter a valid email address');
      return;
    }

    setInviting(true);
    setInviteError('');

    try {
      const result = await createStaffInvite(club.id, inviteEmail.trim());
      await navigator.clipboard.writeText(result.invite_url);
      toast.success('Invite created! Link copied to clipboard.');
      setInviteModalOpen(false);
      setInviteEmail('');
      loadData();
    } catch (err: any) {
      const message = err.response?.data?.error?.message || 'Failed to create invite';
      setInviteError(message);
    } finally {
      setInviting(false);
    }
  };

  const handleRemoveStaff = async () => {
    if (!club || !staffToRemove) return;

    setRemoving(true);

    try {
      await removeStaff(club.id, staffToRemove.id);
      toast.success('Staff member removed');
      setRemoveModalOpen(false);
      setStaffToRemove(null);
      loadData();
    } catch {
      toast.error('Failed to remove staff member');
    } finally {
      setRemoving(false);
    }
  };

  const handleCancelInvite = async (inviteId: string) => {
    if (!club) return;
    if (!window.confirm('Cancel this invite? The link will no longer work.')) return;

    setActionInProgress(inviteId);

    try {
      await cancelStaffInvite(club.id, inviteId);
      toast.success('Invite cancelled');
      loadData();
    } catch {
      toast.error('Failed to cancel invite');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleResendInvite = async (inviteId: string) => {
    if (!club) return;

    setActionInProgress(inviteId);

    try {
      const result = await resendStaffInvite(club.id, inviteId);
      await navigator.clipboard.writeText(result.invite_url);
      setCopiedUrl(result.invite_url);
      toast.success('New invite link copied to clipboard!');
      setTimeout(() => setCopiedUrl(null), 3000);
      loadData();
    } catch {
      toast.error('Failed to resend invite');
    } finally {
      setActionInProgress(null);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const isExpired = (expiresAt: string) => {
    return new Date(expiresAt) < new Date();
  };

  return (
    <div className="h-full overflow-auto">
      <Header title="Staff" />

      <div className="p-6 max-w-4xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <p className="text-text-secondary">
            Manage staff members who can help manage bookings and settings
          </p>
          <Button onClick={() => setInviteModalOpen(true)}>
            <UserPlus className="w-4 h-4 mr-2" />
            Invite Staff
          </Button>
        </div>

        {loading ? (
          <p className="text-text-secondary">Loading...</p>
        ) : (
          <>
            {/* Current Staff */}
            <Card className="mb-6">
              <div className="flex items-center gap-2 mb-4">
                <Users className="w-5 h-5 text-primary" />
                <h2 className="text-lg font-semibold text-text">Staff Members</h2>
                <span className="text-sm text-text-secondary">({staff.length})</span>
              </div>

              {staff.length === 0 ? (
                <p className="text-text-secondary text-center py-8">
                  No staff members yet. Invite someone to help manage your club.
                </p>
              ) : (
                <div className="space-y-3">
                  {staff.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between p-4 bg-background-secondary rounded-lg"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                          <span className="text-primary font-semibold">
                            {member.user?.first_name?.[0]?.toUpperCase() || '?'}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium text-text">
                            {member.user?.first_name} {member.user?.last_name}
                          </p>
                          <p className="text-sm text-text-secondary">
                            {member.user?.email || 'No email'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-xs text-text-tertiary">
                          Joined {formatDate(member.created_at)}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setStaffToRemove(member);
                            setRemoveModalOpen(true);
                          }}
                          className="text-error hover:bg-error/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Pending Invites */}
            {invites.length > 0 && (
              <Card>
                <div className="flex items-center gap-2 mb-4">
                  <Mail className="w-5 h-5 text-warning" />
                  <h2 className="text-lg font-semibold text-text">Pending Invites</h2>
                  <span className="text-sm text-text-secondary">({invites.length})</span>
                </div>

                <div className="space-y-3">
                  {invites.map((invite) => {
                    const expired = isExpired(invite.invite_token_expires_at);
                    return (
                      <div
                        key={invite.id}
                        className="flex items-center justify-between p-4 bg-background-secondary rounded-lg"
                      >
                        <div>
                          <p className="font-medium text-text">{invite.invited_email}</p>
                          <div className="flex items-center gap-3 text-sm text-text-secondary mt-1">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Invited {formatDate(invite.invited_at)}
                            </span>
                            {expired ? (
                              <span className="text-error">Expired</span>
                            ) : (
                              <span>
                                Expires {formatDate(invite.invite_token_expires_at)}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleResendInvite(invite.id)}
                            loading={actionInProgress === invite.id}
                          >
                            {copiedUrl ? (
                              <Check className="w-4 h-4 mr-1" />
                            ) : (
                              <RefreshCw className="w-4 h-4 mr-1" />
                            )}
                            Resend
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCancelInvite(invite.id)}
                            loading={actionInProgress === invite.id}
                            className="text-error hover:bg-error/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}
          </>
        )}
      </div>

      {/* Invite Modal */}
      <Modal
        isOpen={inviteModalOpen}
        onClose={() => {
          setInviteModalOpen(false);
          setInviteEmail('');
          setInviteError('');
        }}
        title="Invite Staff Member"
      >
        <div className="space-y-4">
          <p className="text-text-secondary text-sm">
            Enter the email address of the person you want to invite. They'll receive a link to
            join as staff.
          </p>

          <Input
            label="Email Address"
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="staff@example.com"
          />

          {inviteError && (
            <p className="text-sm text-error">{inviteError}</p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => {
                setInviteModalOpen(false);
                setInviteEmail('');
                setInviteError('');
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleInvite}
              loading={inviting}
              disabled={!inviteEmail.trim()}
            >
              <Copy className="w-4 h-4 mr-2" />
              Create & Copy Link
            </Button>
          </div>
        </div>
      </Modal>

      {/* Remove Confirmation Modal */}
      <Modal
        isOpen={removeModalOpen}
        onClose={() => {
          setRemoveModalOpen(false);
          setStaffToRemove(null);
        }}
        title="Remove Staff Member"
      >
        <div className="space-y-4">
          <p className="text-text-secondary">
            Are you sure you want to remove{' '}
            <span className="font-semibold text-text">
              {staffToRemove?.user?.first_name} {staffToRemove?.user?.last_name}
            </span>{' '}
            from your staff? They will no longer be able to manage bookings or settings.
          </p>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => {
                setRemoveModalOpen(false);
                setStaffToRemove(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleRemoveStaff}
              loading={removing}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Remove
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
