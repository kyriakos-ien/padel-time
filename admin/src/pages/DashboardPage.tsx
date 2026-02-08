import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Users, TrendingUp, Clock, MapPin, Plus, Mail, RefreshCw } from 'lucide-react';
import Header from '../components/layout/Header';
import StatCard from '../components/dashboard/StatCard';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { StatCardSkeleton, CardSkeleton } from '../components/ui/Skeleton';
import { useAuthStore } from '../store/auth';
import { useDashboardStats, usePendingInvites } from '../hooks/queries';
import { resendInvite } from '../api/admin';
import { toast } from '../store/toast';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { club, user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';

  const { data: stats, isLoading: loading } = useDashboardStats(club?.id);
  const { data: pendingData } = usePendingInvites(isAdmin);
  const pendingClubs = pendingData?.clubs ?? [];

  const [resendingId, setResendingId] = useState<string | null>(null);

  const handleResendInvite = async (clubId: string) => {
    setResendingId(clubId);
    try {
      const result = await resendInvite(clubId);
      try {
        await navigator.clipboard.writeText(result.invite_url);
        toast.success('Invite resent and link copied to clipboard!');
      } catch {
        toast.success('Invite resent successfully');
      }
    } catch {
      toast.error('Failed to resend invite');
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
          {loading ? (
            <>
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
            </>
          ) : (
            <>
              <StatCard
                title="Bookings Today"
                value={stats?.bookings_today ?? 0}
                icon={<Calendar className="w-6 h-6" />}
              />
              <StatCard
                title="Bookings This Week"
                value={stats?.bookings_week ?? 0}
                icon={<Users className="w-6 h-6" />}
              />
              <StatCard
                title="Today's Utilization"
                value={`${stats?.utilization_today ?? 0}%`}
                icon={<TrendingUp className="w-6 h-6" />}
              />
              <StatCard
                title="Peak Time"
                value={stats?.peak_time ?? 'N/A'}
                icon={<Clock className="w-6 h-6" />}
              />
            </>
          )}
        </div>

        {/* Quick Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {loading ? (
            <>
              <CardSkeleton />
              <CardSkeleton />
            </>
          ) : (
            <>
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
                    {stats?.bookings_month ?? 0}
                  </span>
                </div>
              </Card>
            </>
          )}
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
