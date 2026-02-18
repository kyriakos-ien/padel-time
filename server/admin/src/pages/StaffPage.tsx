import { useState } from 'react';
import { UserPlus, Trash2, RefreshCw, Copy, Check, Mail, Clock, Users } from 'lucide-react';
import Header from '../components/layout/Header';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import Tooltip from '../components/ui/Tooltip';
import { useAuthStore } from '../store/auth';
import { toast } from '../store/toast';
import { useStaff, useStaffInvites } from '../hooks/queries';
import { useRemoveStaff, useCreateStaffInvite, useCancelStaffInvite, useResendStaffInvite } from '../hooks/mutations';
import { isValidEmail } from '../utils/validation';
import { formatMediumDate } from '../utils/date';
import type { ClubStaff } from '../types';

export default function StaffPage() {
  const { club } = useAuthStore();
  const { data: staff = [], isLoading: loading } = useStaff(club?.id);
  const { data: invites = [] } = useStaffInvites(club?.id);
  const removeStaffMutation = useRemoveStaff(club?.id);
  const createInviteMutation = useCreateStaffInvite(club?.id);
  const cancelInviteMutation = useCancelStaffInvite(club?.id);
  const resendInviteMutation = useResendStaffInvite(club?.id);

  // Invite modal state
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteError, setInviteError] = useState('');

  // Remove confirmation state
  const [removeModalOpen, setRemoveModalOpen] = useState(false);
  const [staffToRemove, setStaffToRemove] = useState<ClubStaff | null>(null);

  // Cancel invite confirmation state
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [inviteToCancel, setInviteToCancel] = useState<string | null>(null);

  // Resend state
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);

  const getInviteUrl = (token: string | null) => {
    if (!token) return '';
    const baseUrl = window.location.origin;
    return `${baseUrl}/staff-invite/${token}`;
  };

  const handleCopyLink = async (invite: { id: string; invite_token: string | null }) => {
    const url = getInviteUrl(invite.invite_token);
    if (!url) {
      toast.error('No invite token available');
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInviteId(invite.id);
      toast.success('Invite link copied to clipboard!');
      setTimeout(() => setCopiedInviteId(null), 2000);
    } catch {
      toast.error('Failed to copy link');
    }
  };

  const handleInvite = async () => {
    if (!club || !inviteEmail.trim()) return;

    if (!isValidEmail(inviteEmail)) {
      setInviteError('Please enter a valid email address');
      return;
    }

    setInviteError('');

    try {
      const result = await createInviteMutation.mutateAsync(inviteEmail.trim());
      try {
        await navigator.clipboard.writeText(result.invite_url);
        toast.success('Invite created! Link copied to clipboard.');
      } catch {
        toast.success('Invite created! Copy the link from the invites list.');
      }
      setInviteModalOpen(false);
      setInviteEmail('');
    } catch (err: any) {
      const message = err.response?.data?.error?.message || 'Failed to create invite';
      setInviteError(message);
    }
  };

  const handleRemoveStaff = async () => {
    if (!club || !staffToRemove) return;

    try {
      await removeStaffMutation.mutateAsync(staffToRemove.id);
      toast.success('Staff member removed');
      setRemoveModalOpen(false);
      setStaffToRemove(null);
    } catch {
      toast.error('Failed to remove staff member');
    }
  };

  const openCancelInvite = (inviteId: string) => {
    setInviteToCancel(inviteId);
    setCancelModalOpen(true);
  };

  const handleCancelInvite = async () => {
    if (!club || !inviteToCancel) return;

    setActionInProgress(inviteToCancel);

    try {
      await cancelInviteMutation.mutateAsync(inviteToCancel);
      toast.success('Invite cancelled');
      setCancelModalOpen(false);
      setInviteToCancel(null);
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
      await resendInviteMutation.mutateAsync(inviteId);
      toast.success('Invite resent! A new email has been sent.');
    } catch {
      toast.error('Failed to resend invite');
    } finally {
      setActionInProgress(null);
    }
  };

  const isExpired = (expiresAt: string) => {
    return new Date(expiresAt) < new Date();
  };

  return (
    <div className="h-full overflow-auto">
      <Header title="Staff" />

      <div className="p-3 sm:p-6 max-w-4xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <p className="text-text-secondary">
            Manage staff members who can help manage bookings and settings
          </p>
          <Button onClick={() => setInviteModalOpen(true)} className="self-end sm:self-auto">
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
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-background-secondary rounded-lg"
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
                      <div className="flex items-center gap-4 self-end sm:self-auto">
                        <span className="text-xs text-text-tertiary">
                          Joined {formatMediumDate(member.created_at)}
                        </span>
                        <Tooltip content="Remove">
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
                        </Tooltip>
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
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-background-secondary rounded-lg"
                      >
                        <div>
                          <p className="font-medium text-text">{invite.invited_email}</p>
                          <div className="flex items-center gap-3 text-sm text-text-secondary mt-1">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Invited {formatMediumDate(invite.invited_at)}
                            </span>
                            {expired ? (
                              <span className="text-error">Expired</span>
                            ) : (
                              <span>
                                Expires {formatMediumDate(invite.invite_token_expires_at)}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 self-end sm:self-auto">
                          <Tooltip content="Copy invite link">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleCopyLink(invite)}
                            >
                              {copiedInviteId === invite.id ? (
                                <Check className="w-4 h-4 text-secondary" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </Button>
                          </Tooltip>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleResendInvite(invite.id)}
                            loading={actionInProgress === invite.id}
                          >
                            <RefreshCw className="w-4 h-4 mr-1" />
                            Resend
                          </Button>
                          <Tooltip content="Cancel invite">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openCancelInvite(invite.id)}
                              loading={actionInProgress === invite.id}
                              className="text-error hover:bg-error/10"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </Tooltip>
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
        <form onSubmit={(e) => { e.preventDefault(); handleInvite(); }} className="space-y-4">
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
              type="button"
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
              type="submit"
              loading={createInviteMutation.isPending}
              disabled={!inviteEmail.trim()}
            >
              <Copy className="w-4 h-4 mr-2" />
              Create & Copy Link
            </Button>
          </div>
        </form>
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
              Keep
            </Button>
            <Button
              variant="danger"
              onClick={handleRemoveStaff}
              loading={removeStaffMutation.isPending}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Remove
            </Button>
          </div>
        </div>
      </Modal>

      {/* Cancel Invite Confirmation Modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setInviteToCancel(null);
        }}
        title="Cancel Invite"
      >
        <div className="space-y-4">
          <p className="text-text-secondary">
            Cancel this invite? The link will no longer work.
          </p>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => {
                setCancelModalOpen(false);
                setInviteToCancel(null);
              }}
            >
              Keep Invite
            </Button>
            <Button
              variant="danger"
              onClick={handleCancelInvite}
              loading={actionInProgress === inviteToCancel}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Cancel Invite
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
