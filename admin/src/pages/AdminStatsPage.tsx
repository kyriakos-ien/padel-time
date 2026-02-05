import { useState, useEffect } from 'react';
import { Users, Building2, Calendar, DollarSign, UserCheck, Shield, TrendingUp } from 'lucide-react';
import Card from '../components/ui/Card';
import { toast } from '../store/toast';
import { getPlatformStats } from '../api/superadmin';
import type { PlatformStats } from '../types';

// ---- DUMMY DATA (remove when backend is connected) ----
const USE_DUMMY_DATA = true;

const DUMMY_STATS: PlatformStats = {
  users: {
    total: 1247,
    players: 1089,
    club_owners: 152,
    admins: 6,
    new_this_month: 87,
  },
  clubs: {
    total: 48,
    active: 41,
  },
  bookings: {
    total: 8934,
    confirmed: 7821,
    pending: 156,
    this_month: 642,
  },
  revenue: {
    total: 312450,
    this_month: 28340,
    currency: 'EUR',
  },
};
// ---- END DUMMY DATA ----

function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n);
}

export default function AdminStatsPage() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    setLoading(true);
    try {
      if (USE_DUMMY_DATA) {
        await new Promise((r) => setTimeout(r, 400));
        setStats(DUMMY_STATS);
      } else {
        const data = await getPlatformStats();
        setStats(data);
      }
    } catch {
      toast.error('Failed to load platform stats');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="h-full overflow-auto">
        <header className="h-16 bg-white border-b border-border px-6 flex items-center">
          <h1 className="text-xl font-semibold text-text">Platform Stats</h1>
        </header>
        <div className="p-6 text-center py-12 text-text-secondary">Loading stats...</div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="h-full overflow-auto">
        <header className="h-16 bg-white border-b border-border px-6 flex items-center">
          <h1 className="text-xl font-semibold text-text">Platform Stats</h1>
        </header>
        <div className="p-6 text-center py-12 text-text-secondary">No data available</div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <header className="h-16 bg-white border-b border-border px-6 flex items-center">
        <h1 className="text-xl font-semibold text-text">Platform Stats</h1>
      </header>

      <div className="p-6 max-w-7xl">
        {/* Top-level Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Card>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-text-secondary mb-1">Total Users</p>
                <p className="text-2xl font-bold text-text">{formatNumber(stats.users.total)}</p>
                <p className="text-sm text-text-tertiary mt-1">
                  +{stats.users.new_this_month} this month
                </p>
              </div>
              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <Users className="w-5 h-5 text-primary" />
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-text-secondary mb-1">Total Clubs</p>
                <p className="text-2xl font-bold text-text">{formatNumber(stats.clubs.total)}</p>
                <p className="text-sm text-text-tertiary mt-1">
                  {stats.clubs.active} active
                </p>
              </div>
              <div className="w-10 h-10 bg-secondary/10 rounded-lg flex items-center justify-center">
                <Building2 className="w-5 h-5 text-secondary" />
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-text-secondary mb-1">Total Bookings</p>
                <p className="text-2xl font-bold text-text">{formatNumber(stats.bookings.total)}</p>
                <p className="text-sm text-text-tertiary mt-1">
                  {formatNumber(stats.bookings.this_month)} this month
                </p>
              </div>
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <Calendar className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-text-secondary mb-1">Total Revenue</p>
                <p className="text-2xl font-bold text-text">
                  {formatCurrency(stats.revenue.total, stats.revenue.currency)}
                </p>
                <p className="text-sm text-text-tertiary mt-1">
                  {formatCurrency(stats.revenue.this_month, stats.revenue.currency)} this month
                </p>
              </div>
              <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-amber-600" />
              </div>
            </div>
          </Card>
        </div>

        {/* Detail Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* User Breakdown */}
          <Card>
            <h3 className="text-lg font-semibold text-text mb-4">User Breakdown</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-background-secondary rounded-lg">
                <div className="flex items-center gap-3">
                  <UserCheck className="w-5 h-5 text-gray-500" />
                  <span className="text-sm font-medium text-text">Players</span>
                </div>
                <span className="text-sm font-semibold text-text">{formatNumber(stats.users.players)}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-background-secondary rounded-lg">
                <div className="flex items-center gap-3">
                  <Building2 className="w-5 h-5 text-blue-500" />
                  <span className="text-sm font-medium text-text">Club Owners</span>
                </div>
                <span className="text-sm font-semibold text-text">{formatNumber(stats.users.club_owners)}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-background-secondary rounded-lg">
                <div className="flex items-center gap-3">
                  <Shield className="w-5 h-5 text-red-500" />
                  <span className="text-sm font-medium text-text">Admins</span>
                </div>
                <span className="text-sm font-semibold text-text">{formatNumber(stats.users.admins)}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-primary/5 rounded-lg border border-primary/20">
                <div className="flex items-center gap-3">
                  <TrendingUp className="w-5 h-5 text-primary" />
                  <span className="text-sm font-medium text-text">New this month</span>
                </div>
                <span className="text-sm font-semibold text-primary">+{formatNumber(stats.users.new_this_month)}</span>
              </div>
            </div>
          </Card>

          {/* Club Stats */}
          <Card>
            <h3 className="text-lg font-semibold text-text mb-4">Club Stats</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-background-secondary rounded-lg">
                <span className="text-sm font-medium text-text">Total Clubs</span>
                <span className="text-sm font-semibold text-text">{formatNumber(stats.clubs.total)}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-background-secondary rounded-lg">
                <span className="text-sm font-medium text-text">Active</span>
                <span className="text-sm font-semibold text-green-600">{formatNumber(stats.clubs.active)}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-background-secondary rounded-lg">
                <span className="text-sm font-medium text-text">Inactive</span>
                <span className="text-sm font-semibold text-amber-600">{formatNumber(stats.clubs.total - stats.clubs.active)}</span>
              </div>
            </div>
          </Card>

          {/* Booking Stats */}
          <Card>
            <h3 className="text-lg font-semibold text-text mb-4">Booking Stats</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-background-secondary rounded-lg">
                <span className="text-sm font-medium text-text">Confirmed</span>
                <span className="text-sm font-semibold text-green-600">{formatNumber(stats.bookings.confirmed)}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-background-secondary rounded-lg">
                <span className="text-sm font-medium text-text">Pending</span>
                <span className="text-sm font-semibold text-amber-600">{formatNumber(stats.bookings.pending)}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-primary/5 rounded-lg border border-primary/20">
                <span className="text-sm font-medium text-text">This month</span>
                <span className="text-sm font-semibold text-primary">{formatNumber(stats.bookings.this_month)}</span>
              </div>
            </div>
          </Card>

          {/* Revenue Stats */}
          <Card>
            <h3 className="text-lg font-semibold text-text mb-4">Revenue</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-background-secondary rounded-lg">
                <span className="text-sm font-medium text-text">All-time</span>
                <span className="text-sm font-semibold text-text">
                  {formatCurrency(stats.revenue.total, stats.revenue.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between p-3 bg-primary/5 rounded-lg border border-primary/20">
                <span className="text-sm font-medium text-text">This month</span>
                <span className="text-sm font-semibold text-primary">
                  {formatCurrency(stats.revenue.this_month, stats.revenue.currency)}
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
