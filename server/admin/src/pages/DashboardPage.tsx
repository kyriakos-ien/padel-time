import { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Users,
  TrendingUp,
  TrendingDown,
  Clock,
  Mail,
  RefreshCw,
  DollarSign,
  ArrowRight,
  ChevronDown,
  AlertTriangle,
  Phone,
  X,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';
import Header from '../components/layout/Header';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { StatCardSkeleton } from '../components/ui/Skeleton';
import { useAuthStore } from '../store/auth';
import { useDashboardStats, usePendingInvites, useCancellationAlerts } from '../hooks/queries';
import { resendInvite } from '../api/admin';
import { useDismissCancellationAlert } from '../hooks/mutations';
import { toast } from '../store/toast';
import { formatShortDate, formatTime } from '../utils/date';
import { formatCurrency } from '../utils/format';
import type { DashboardPeriod } from '../types';

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const PERIOD_OPTIONS: { value: DashboardPeriod; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'year', label: 'This Year' },
];

function getPeriodLabel(period: DashboardPeriod): { bookings: string; revenue: string; utilization: string } {
  switch (period) {
    case 'today':
      return { bookings: 'Today', revenue: "Today's Revenue", utilization: "Today's Utilization" };
    case 'week':
      return { bookings: 'This Week', revenue: 'Weekly Revenue', utilization: 'Weekly Utilization' };
    case 'year':
      return { bookings: 'This Year', revenue: 'Yearly Revenue', utilization: 'Yearly Utilization' };
    case 'month':
    default:
      return { bookings: 'This Month', revenue: 'Monthly Revenue', utilization: 'Monthly Utilization' };
  }
}

function formatChartDate(dateStr: string): string {
  const date = new Date(dateStr);
  return `${date.getDate()}/${date.getMonth() + 1}`;
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { club, user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const isOwner = isAdmin || club?.owner_user_id === user?.id;

  const [period, setPeriod] = useState<DashboardPeriod>('month');
  const [showPeriodDropdown, setShowPeriodDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data: stats, isLoading: loading } = useDashboardStats(club?.id, period);
  const { data: pendingData } = usePendingInvites(isAdmin);
  const pendingInvites = pendingData?.invites ?? [];
  const { data: cancellationAlerts = [] } = useCancellationAlerts(club?.id);
  const dismissAlertMutation = useDismissCancellationAlert(club?.id);

  const [resendingId, setResendingId] = useState<string | null>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowPeriodDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleResendInvite = async (userId: string) => {
    setResendingId(userId);
    try {
      const result = await resendInvite(userId);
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

  // Check if we have revenue data (owner only)
  const hasRevenueData = stats?.revenue_today !== undefined;
  const labels = getPeriodLabel(period);

  // Prepare chart data
  const dailyChartData = useMemo(() => {
    if (!stats?.daily_breakdown) return [];
    return stats.daily_breakdown.map((d) => ({
      date: formatChartDate(d.date),
      revenue: d.revenue / 100,
      bookings: d.bookings,
    }));
  }, [stats?.daily_breakdown]);

  const weekdayChartData = useMemo(() => {
    if (!stats?.weekday_breakdown) return [];
    return stats.weekday_breakdown.map((d) => ({
      day: WEEKDAY_NAMES[d.weekday],
      revenue: d.revenue / 100,
      bookings: d.bookings,
    }));
  }, [stats?.weekday_breakdown]);

  const hourlyChartData = useMemo(() => {
    if (!stats?.hourly_breakdown) return [];
    return stats.hourly_breakdown.map((h) => ({
      hour: `${h.hour.toString().padStart(2, '0')}:00`,
      bookings: h.bookings,
      revenue: h.revenue / 100,
    }));
  }, [stats?.hourly_breakdown]);

  const currency = stats?.currency || 'EUR';
  const currencySymbol = currency === 'EUR' ? '€' : '$';
  const selectedPeriodLabel = PERIOD_OPTIONS.find((p) => p.value === period)?.label || 'This Month';

  return (
    <div className="h-full overflow-auto">
      <Header title="Dashboard" />

      <div className="p-3 sm:p-6">
        {/* Cancellation Alerts */}
        {cancellationAlerts.length > 0 && (
          <div className="mb-6 space-y-3">
            {cancellationAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex items-start gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded-lg"
              >
                <AlertTriangle className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-amber-800">
                    {alert.customer_name || 'A player'} cancelled their booking
                    {alert.court_name ? ` on ${alert.court_name}` : ''}
                    {' '}({formatShortDate(alert.start_at)} at {formatTime(alert.start_at)})
                  </p>
                  {alert.customer_phone && (
                    <div className="flex items-center gap-1.5 mt-1">
                      <Phone className="w-3.5 h-3.5 text-amber-600" />
                      <a
                        href={`tel:${alert.customer_phone}`}
                        className="text-sm text-amber-700 underline hover:text-amber-900"
                      >
                        {alert.customer_phone}
                      </a>
                      <span className="text-xs text-amber-600">— call to verify this was intended</span>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => dismissAlertMutation.mutate(alert.id)}
                  className="flex-shrink-0 p-1 rounded hover:bg-yellow-100 transition-colors"
                  title="Dismiss"
                >
                  <X className="w-4 h-4 text-amber-600" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Period Selector */}
        <div className="mb-6" ref={dropdownRef}>
          <div className="relative inline-block">
            <button
              onClick={() => setShowPeriodDropdown(!showPeriodDropdown)}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-border rounded-lg hover:bg-background-secondary transition-colors"
            >
              <Calendar className="w-4 h-4 text-text-secondary" />
              <span className="font-medium text-text">{selectedPeriodLabel}</span>
              <ChevronDown className={`w-4 h-4 text-text-secondary transition-transform ${showPeriodDropdown ? 'rotate-180' : ''}`} />
            </button>

            {showPeriodDropdown && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-border rounded-lg shadow-lg z-10 min-w-[140px]">
                {PERIOD_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => {
                      setPeriod(option.value);
                      setShowPeriodDropdown(false);
                    }}
                    className={`w-full px-4 py-2 text-left hover:bg-background-secondary first:rounded-t-lg last:rounded-b-lg ${
                      period === option.value ? 'bg-primary/5 text-primary font-medium' : 'text-text'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Stats Grid - Row 1: Core Stats (All Users) */}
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
              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-text-secondary mb-1">Bookings {labels.bookings}</p>
                    <p className="text-2xl font-bold text-text">{stats?.bookings_today ?? 0}</p>
                  </div>
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                    <Calendar className="w-5 h-5 text-primary" />
                  </div>
                </div>
              </Card>

              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-text-secondary mb-1">{labels.utilization}</p>
                    <p className="text-2xl font-bold text-text">{stats?.utilization_today ?? 0}%</p>
                  </div>
                  <div className="w-10 h-10 bg-secondary/10 rounded-lg flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-secondary" />
                  </div>
                </div>
              </Card>

              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-text-secondary mb-1">Peak Time</p>
                    <p className="text-2xl font-bold text-text">{stats?.peak_time ?? 'N/A'}</p>
                  </div>
                  <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-600" />
                  </div>
                </div>
              </Card>

              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-text-secondary mb-1">Most Popular Court</p>
                    <p className="text-2xl font-bold text-text">{stats?.most_popular_court?.name ?? 'N/A'}</p>
                    {stats?.most_popular_court && (
                      <p className="text-sm text-text-tertiary mt-1">{stats.most_popular_court.count} bookings</p>
                    )}
                  </div>
                  <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                    <Users className="w-5 h-5 text-purple-600" />
                  </div>
                </div>
              </Card>
            </>
          )}
        </div>

        {/* Stats Grid - Row 2: Revenue (Owner Only) */}
        {isOwner && hasRevenueData && !loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <Card>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-text-secondary mb-1">{labels.revenue}</p>
                  <p className="text-2xl font-bold text-text">
                    {formatCurrency((stats?.revenue_month ?? 0) / 100, currency)}
                  </p>
                  {stats?.revenue_change_percent !== undefined && stats.revenue_change_percent !== 0 && (
                    <p className={`text-sm mt-1 flex items-center gap-1 ${
                      stats.revenue_change_percent >= 0 ? 'text-secondary' : 'text-error'
                    }`}>
                      {stats.revenue_change_percent >= 0 ? (
                        <TrendingUp className="w-4 h-4" />
                      ) : (
                        <TrendingDown className="w-4 h-4" />
                      )}
                      {stats.revenue_change_percent >= 0 ? '+' : ''}{stats.revenue_change_percent}% vs last period
                    </p>
                  )}
                </div>
                <div className="w-10 h-10 bg-secondary/10 rounded-lg flex items-center justify-center">
                  <DollarSign className="w-5 h-5 text-secondary" />
                </div>
              </div>
            </Card>

            <Card>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-text-secondary mb-1">Online Bookings</p>
                  <p className="text-2xl font-bold text-text">{stats?.online_bookings ?? 0}</p>
                  <p className="text-sm text-text-tertiary mt-1">{labels.bookings.toLowerCase()}</p>
                </div>
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-blue-600" />
                </div>
              </div>
            </Card>

            <Card>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-text-secondary mb-1">Walk-in Bookings</p>
                  <p className="text-2xl font-bold text-text">{stats?.walkin_bookings ?? 0}</p>
                  <p className="text-sm text-text-tertiary mt-1">{labels.bookings.toLowerCase()}</p>
                </div>
                <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                  <Users className="w-5 h-5 text-amber-600" />
                </div>
              </div>
            </Card>

            <Card>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-text-secondary mb-1">Total Bookings</p>
                  <p className="text-2xl font-bold text-text">{stats?.bookings_month ?? 0}</p>
                  <p className="text-sm text-text-tertiary mt-1">{labels.bookings.toLowerCase()}</p>
                </div>
                <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-primary" />
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* Charts Row (Owner Only) */}
        {isOwner && hasRevenueData && !loading && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <Card>
              <h3 className="text-lg font-semibold text-text mb-4">Revenue Trend</h3>
              {dailyChartData.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={dailyChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#6b7280" />
                      <YAxis tick={{ fontSize: 12 }} stroke="#6b7280" tickFormatter={(v) => `${currencySymbol}${v}`} />
                      <Tooltip formatter={(value) => typeof value === 'number' ? formatCurrency(value, currency) : value} />
                      <Line type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6', strokeWidth: 2 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-text-tertiary">No data yet</div>
              )}
            </Card>

            <Card>
              <h3 className="text-lg font-semibold text-text mb-4">Bookings by Day of Week</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weekdayChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="#6b7280" />
                    <YAxis tick={{ fontSize: 12 }} stroke="#6b7280" />
                    <Tooltip />
                    <Bar dataKey="bookings" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Bookings" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        )}

        {/* Peak Hours Chart (Owner Only) */}
        {isOwner && hasRevenueData && !loading && hourlyChartData.length > 0 && (
          <Card className="mb-6">
            <h3 className="text-lg font-semibold text-text mb-4">Peak Hours</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourlyChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="hour" tick={{ fontSize: 12 }} stroke="#6b7280" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#6b7280" />
                  <Tooltip />
                  <Bar dataKey="bookings" fill="#10b981" radius={[4, 4, 0, 0]} name="Bookings" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}

        {/* Upcoming Bookings (Owner Only) */}
        {isOwner && hasRevenueData && !loading && stats?.upcoming_bookings && stats.upcoming_bookings.length > 0 && (
          <Card className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-text">Upcoming Bookings</h3>
              <Button variant="ghost" size="sm" onClick={() => navigate('/calendar')}>
                View all <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
            <div className="space-y-3">
              {stats.upcoming_bookings.map((booking) => (
                <div
                  key={booking.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 bg-background-secondary rounded-lg"
                >
                  <div className="flex items-center gap-4">
                    <div className="text-center min-w-[60px]">
                      <p className="text-xs text-text-tertiary">{formatShortDate(booking.start_at)}</p>
                      <p className="text-sm font-semibold text-text">{formatTime(booking.start_at)}</p>
                    </div>
                    <div>
                      <p className="font-medium text-text">{booking.customer_name}</p>
                      <p className="text-sm text-text-secondary">{booking.court_name}</p>
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    booking.type === 'MANUAL'
                      ? 'bg-booking-manual/20 text-booking-manual-border'
                      : 'bg-booking-online/20 text-booking-online-border'
                  }`}>
                    {booking.type === 'MANUAL' ? 'Walk-in' : 'Online'}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Admin: Pending Club Owner Invites */}
        {isAdmin && pendingInvites.length > 0 && (
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-text">Pending Club Owner Invites</h3>
              <span className="px-2 py-1 bg-warning/10 text-warning text-sm rounded-full">
                {pendingInvites.length} pending
              </span>
            </div>

            <div className="space-y-3">
              {pendingInvites.map((invite) => (
                <div
                  key={invite.id}
                  className="flex items-center justify-between p-4 bg-background-secondary rounded-lg"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-text-secondary" />
                      <span className="font-medium text-text">{invite.email}</span>
                      {invite.expired && (
                        <span className="px-2 py-0.5 bg-error/10 text-error text-xs rounded">Expired</span>
                      )}
                    </div>
                    <p className={`text-sm mt-1 ${invite.days_since_invite > 5 ? 'text-warning' : 'text-text-secondary'}`}>
                      {invite.days_since_invite === 0
                        ? 'Invited today'
                        : `Invited ${invite.days_since_invite} days ago`}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleResendInvite(invite.id)}
                    loading={resendingId === invite.id}
                  >
                    <RefreshCw className="w-4 h-4 mr-1" />
                    Resend
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
