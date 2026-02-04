import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Users, TrendingUp, Clock, MapPin, Plus, Mail, RefreshCw, Copy, Check } from 'lucide-react';
import Header from '../components/layout/Header';
import StatCard from '../components/dashboard/StatCard';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { useAuthStore } from '../store/auth';
import { getDashboardStats } from '../api/bookings';
import { getPendingInvites, resendInvite } from '../api/admin';
import type { DashboardStats, PendingClub } from '../types';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { club, user } = useAuthStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  // Admin-only state for pending invites
  const [pendingClubs, setPendingClubs] = useState<PendingClub[]>([]);
  const [pendingLoading, setPendingLoading] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (club) {
      loadStats();
    }
    if (isAdmin) {
      loadPendingInvites();
    }
  }, [club, isAdmin]);

  const loadStats = async () => {
    if (!club) return;
    try {
      const data = await getDashboardStats(club.id);
      setStats(data);
    } catch (error) {
      // Use mock data for now if API doesn't exist
      setStats({
        bookings_today: 12,
        bookings_week: 45,
        bookings_month: 180,
        utilization_today: 75,
        most_popular_court: { name: 'Court 1', count: 8 },
        peak_time: '18:00 - 20:00',
      });
    } finally {
      setLoading(false);
    }
  };

  const loadPendingInvites = async () => {
    setPendingLoading(true);
    try {
      const data = await getPendingInvites();
      setPendingClubs(data.clubs);
    } catch (error) {
      console.error('Failed to load pending invites:', error);
    } finally {
      setPendingLoading(false);
    }
  };

  const handleResendInvite = async (clubId: string) => {
    setResendingId(clubId);
    try {
      const result = await resendInvite(clubId);
      // Copy new URL to clipboard
      await navigator.clipboard.writeText(result.invite_url);
      setCopiedUrl(result.invite_url);
      setTimeout(() => setCopiedUrl(null), 3000);
      // Refresh the list
      loadPendingInvites();
    } catch (error) {
      console.error('Failed to resend invite:', error);
    } finally {
      setResendingId(null);
    }
  };

  return (
    <div className="h-full">
      <Header title="Dashboard" />

      <div className="p-6">
        {/* Quick Actions */}
        <div className="flex gap-4 mb-6">
          <Button onClick={() => navigate('/calendar')}>
            <Calendar className="w-4 h-4 mr-2" />
            View Calendar
          </Button>
          <Button variant="outline" onClick={() => navigate('/courts')}>
            <MapPin className="w-4 h-4 mr-2" />
            Manage Courts
          </Button>
          {isAdmin && (
            <Button variant="secondary" onClick={() => navigate('/invite-club')}>
              <Plus className="w-4 h-4 mr-2" />
              Invite Club
            </Button>
          )}
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard
            title="Bookings Today"
            value={loading ? '-' : stats?.bookings_today ?? 0}
            icon={<Calendar className="w-6 h-6" />}
          />
          <StatCard
            title="Bookings This Week"
            value={loading ? '-' : stats?.bookings_week ?? 0}
            icon={<Users className="w-6 h-6" />}
          />
          <StatCard
            title="Today's Utilization"
            value={loading ? '-' : `${stats?.utilization_today ?? 0}%`}
            icon={<TrendingUp className="w-6 h-6" />}
          />
          <StatCard
            title="Peak Time"
            value={loading ? '-' : stats?.peak_time ?? 'N/A'}
            icon={<Clock className="w-6 h-6" />}
          />
        </div>

        {/* Quick Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <h3 className="text-lg font-semibold text-text mb-4">Most Popular Court</h3>
            {stats?.most_popular_court ? (
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">{stats.most_popular_court.name}</span>
                <span className="text-2xl font-bold text-primary">
                  {stats.most_popular_court.count} bookings
                </span>
              </div>
            ) : (
              <p className="text-text-secondary">No data available</p>
            )}
          </Card>

          <Card>
            <h3 className="text-lg font-semibold text-text mb-4">Monthly Overview</h3>
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">Total Bookings</span>
              <span className="text-2xl font-bold text-primary">
                {loading ? '-' : stats?.bookings_month ?? 0}
              </span>
            </div>
          </Card>
        </div>

        {/* Admin: Pending Club Invites */}
        {isAdmin && pendingClubs.length > 0 && (
          <div className="mt-6">
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-text">Pending Club Invites</h3>
                <span className="px-2 py-1 bg-warning/10 text-warning text-sm rounded-full">
                  {pendingClubs.length} pending
                </span>
              </div>

              {copiedUrl && (
                <div className="mb-4 p-3 bg-secondary/10 border border-secondary/20 rounded-lg flex items-center gap-2">
                  <Check className="w-4 h-4 text-secondary" />
                  <span className="text-sm text-secondary">New invite link copied to clipboard!</span>
                </div>
              )}

              <div className="space-y-3">
                {pendingClubs.map((pendingClub) => (
                  <div
                    key={pendingClub.id}
                    className="flex items-center justify-between p-4 bg-background-secondary rounded-lg"
                  >
                    <div className="flex-1">
                      <h4 className="font-medium text-text">{pendingClub.name}</h4>
                      <div className="flex items-center gap-4 text-sm text-text-secondary mt-1">
                        <span className="flex items-center gap-1">
                          <Mail className="w-3 h-3" />
                          {pendingClub.owner_email}
                        </span>
                        <span>{pendingClub.city}, {pendingClub.country}</span>
                        <span className={pendingClub.days_since_invite > 5 ? 'text-warning' : ''}>
                          {pendingClub.days_since_invite === 0
                            ? 'Invited today'
                            : `${pendingClub.days_since_invite} days ago`}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleResendInvite(pendingClub.id)}
                      loading={resendingId === pendingClub.id}
                    >
                      <RefreshCw className="w-4 h-4 mr-1" />
                      Resend
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
