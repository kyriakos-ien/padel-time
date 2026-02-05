import { useState, useMemo } from 'react';
import {
  DollarSign,
  Calendar as CalendarIcon,
  TrendingUp,
  TrendingDown,
  Download,
  Users,
  CreditCard,
  Clock,
  ChevronDown,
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
import { useAuthStore } from '../store/auth';
import { toast } from '../store/toast';
import { useRevenueData, usePayouts } from '../hooks/queries';
import { exportRevenueCSV } from '../api/revenue';
import { formatShortDate } from '../utils/date';

type DatePreset = 'today' | 'week' | 'month' | 'year';

const DATE_PRESETS: { label: string; value: DatePreset }[] = [
  { label: 'Today', value: 'today' },
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' },
  { label: 'This Year', value: 'year' },
];

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getDateRange(preset: DatePreset): { from: string; to: string } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayStr = today.toISOString();
  const endOfDay = new Date(today.getTime() + 24 * 60 * 60 * 1000 - 1).toISOString();

  switch (preset) {
    case 'today':
      return { from: todayStr, to: endOfDay };
    case 'week': {
      const startOfWeek = new Date(today);
      startOfWeek.setDate(today.getDate() - today.getDay());
      return { from: startOfWeek.toISOString(), to: endOfDay };
    }
    case 'month': {
      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      return { from: startOfMonth.toISOString(), to: endOfDay };
    }
    case 'year': {
      const startOfYear = new Date(today.getFullYear(), 0, 1);
      return { from: startOfYear.toISOString(), to: endOfDay };
    }
  }
}

function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

function formatPercentChange(current: number, previous: number): string {
  if (previous === 0) return current > 0 ? '+100%' : '0%';
  const change = ((current - previous) / previous) * 100;
  const sign = change >= 0 ? '+' : '';
  return `${sign}${change.toFixed(1)}%`;
}

export default function RevenuePage() {
  const { club, user } = useAuthStore();
  const [preset, setPreset] = useState<DatePreset>('month');
  const [showPresetDropdown, setShowPresetDropdown] = useState(false);

  const isOwner = user?.role === 'ADMIN' || club?.owner_user_id === user?.id;
  const dateRange = useMemo(() => getDateRange(preset), [preset]);

  const { data: revenueData, isLoading: revenueLoading } = useRevenueData(club?.id, dateRange, isOwner);
  const { data: payoutsData, isLoading: payoutsLoading } = usePayouts(club?.id, isOwner);

  const stats = revenueData ?? null;
  const payouts = payoutsData ?? [];
  const loading = revenueLoading || payoutsLoading;

  const handleExport = () => {
    if (!stats) return;
    exportRevenueCSV(stats, payouts, dateRange);
    toast.success('Report exported successfully');
  };

  const revenueChange = useMemo(() => {
    if (!stats?.previous_period) return null;
    return {
      revenue: formatPercentChange(stats.total_revenue, stats.previous_period.total_revenue),
      bookings: formatPercentChange(stats.confirmed_bookings, stats.previous_period.total_bookings),
      isRevenueUp: stats.total_revenue >= (stats.previous_period.total_revenue || 0),
      isBookingsUp: stats.confirmed_bookings >= (stats.previous_period.total_bookings || 0),
    };
  }, [stats]);

  const dailyChartData = useMemo(() => {
    if (!stats) return [];
    return stats.daily_breakdown.map((d) => ({
      date: formatShortDate(d.date),
      revenue: d.revenue / 100,
      bookings: d.bookings,
    }));
  }, [stats]);

  const weekdayChartData = useMemo(() => {
    if (!stats) return [];
    return stats.weekday_breakdown.map((d) => ({
      day: WEEKDAY_NAMES[d.weekday],
      revenue: d.revenue / 100,
      bookings: d.bookings,
    }));
  }, [stats]);

  const hourlyChartData = useMemo(() => {
    if (!stats) return [];
    return stats.hourly_breakdown
      .filter((h) => h.bookings > 0)
      .map((h) => ({
        hour: `${h.hour.toString().padStart(2, '0')}:00`,
        bookings: h.bookings,
        revenue: h.revenue / 100,
      }));
  }, [stats]);

  const pendingPayout = useMemo(() => {
    return payouts.filter((p) => p.status === 'PENDING').reduce((acc, p) => acc + p.amount_net, 0) / 100;
  }, [payouts]);

  if (!isOwner) {
    return (
      <div className="h-full overflow-auto">
        <Header title="Revenue" />
        <div className="p-6">
          <Card className="text-center py-12">
            <DollarSign className="w-12 h-12 text-text-tertiary mx-auto mb-4" />
            <h2 className="text-lg font-semibold text-text mb-2">Access Restricted</h2>
            <p className="text-text-secondary">
              Revenue information is only available to club owners.
            </p>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <Header title="Revenue" />

      <div className="p-6 max-w-7xl">
        {/* Header with date filter and export */}
        <div className="flex items-center justify-between mb-6">
          <div className="relative">
            <button
              onClick={() => setShowPresetDropdown(!showPresetDropdown)}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-border rounded-lg hover:bg-background-secondary transition-colors"
            >
              <CalendarIcon className="w-4 h-4 text-text-secondary" />
              <span className="font-medium">
                {DATE_PRESETS.find((p) => p.value === preset)?.label}
              </span>
              <ChevronDown className="w-4 h-4 text-text-secondary" />
            </button>

            {showPresetDropdown && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setShowPresetDropdown(false)}
                />
                <div className="absolute top-full left-0 mt-1 bg-white border border-border rounded-lg shadow-lg z-20 min-w-[160px]">
                  {DATE_PRESETS.map((p) => (
                    <button
                      key={p.value}
                      onClick={() => {
                        setPreset(p.value);
                        setShowPresetDropdown(false);
                      }}
                      className={`w-full px-4 py-2 text-left hover:bg-background-secondary transition-colors first:rounded-t-lg last:rounded-b-lg ${
                        preset === p.value ? 'bg-primary/10 text-primary' : 'text-text'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <Button onClick={handleExport} variant="outline" disabled={!stats || loading}>
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
        </div>

        {loading ? (
          <div className="text-center py-12 text-text-secondary">Loading revenue data...</div>
        ) : !stats ? (
          <div className="text-center py-12 text-text-secondary">No data available</div>
        ) : (
          <>
            {/* Stat Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-text-secondary mb-1">Total Revenue</p>
                    <p className="text-2xl font-bold text-text">
                      {formatCurrency(stats.total_revenue / 100, stats.currency)}
                    </p>
                    {revenueChange && (
                      <p className={`text-sm mt-1 flex items-center gap-1 ${revenueChange.isRevenueUp ? 'text-secondary' : 'text-error'}`}>
                        {revenueChange.isRevenueUp ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                        {revenueChange.revenue} vs prev. period
                      </p>
                    )}
                  </div>
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                    <DollarSign className="w-5 h-5 text-primary" />
                  </div>
                </div>
              </Card>

              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-text-secondary mb-1">Total Bookings</p>
                    <p className="text-2xl font-bold text-text">{stats.confirmed_bookings}</p>
                    {revenueChange && (
                      <p className={`text-sm mt-1 flex items-center gap-1 ${revenueChange.isBookingsUp ? 'text-secondary' : 'text-error'}`}>
                        {revenueChange.isBookingsUp ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                        {revenueChange.bookings} vs prev. period
                      </p>
                    )}
                  </div>
                  <div className="w-10 h-10 bg-secondary/10 rounded-lg flex items-center justify-center">
                    <Users className="w-5 h-5 text-secondary" />
                  </div>
                </div>
              </Card>

              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-text-secondary mb-1">Online Revenue</p>
                    <p className="text-2xl font-bold text-text">
                      {formatCurrency(stats.revenue_by_type.online / 100, stats.currency)}
                    </p>
                    <p className="text-sm text-text-tertiary mt-1">{stats.bookings_by_type.online} bookings</p>
                  </div>
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-blue-600" />
                  </div>
                </div>
              </Card>

              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-text-secondary mb-1">Upcoming Revenue</p>
                    <p className="text-2xl font-bold text-text">
                      {formatCurrency(stats.scheduled_revenue / 100, stats.currency)}
                    </p>
                    <p className="text-sm text-text-tertiary mt-1">{stats.scheduled_bookings} upcoming bookings</p>
                  </div>
                  <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-600" />
                  </div>
                </div>
              </Card>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              <Card>
                <h3 className="text-lg font-semibold text-text mb-4">Revenue Over Time</h3>
                {dailyChartData.length > 0 ? (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={dailyChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#6b7280" />
                        <YAxis tick={{ fontSize: 12 }} stroke="#6b7280" tickFormatter={(v) => `${stats.currency === 'EUR' ? '\u20AC' : '$'}${v}`} />
                        <Tooltip formatter={(value) => typeof value === 'number' ? formatCurrency(value, stats.currency) : value} />
                        <Line type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6', strokeWidth: 2 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-64 flex items-center justify-center text-text-tertiary">No data for this period</div>
                )}
              </Card>

              <Card>
                <h3 className="text-lg font-semibold text-text mb-4">Revenue by Day of Week</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weekdayChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="#6b7280" />
                      <YAxis tick={{ fontSize: 12 }} stroke="#6b7280" tickFormatter={(v) => `${stats.currency === 'EUR' ? '\u20AC' : '$'}${v}`} />
                      <Tooltip formatter={(value) => typeof value === 'number' ? formatCurrency(value, stats.currency) : value} />
                      <Bar dataKey="revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>

            {/* Peak Hours */}
            <Card className="mb-6">
              <h3 className="text-lg font-semibold text-text mb-4">Peak Hours Analysis</h3>
              {hourlyChartData.length > 0 ? (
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
              ) : (
                <div className="h-64 flex items-center justify-center text-text-tertiary">No bookings data for this period</div>
              )}
            </Card>

            {/* Payouts Section */}
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-text">Payouts</h3>
                {pendingPayout > 0 && (
                  <div className="px-3 py-1 bg-warning/10 text-warning rounded-full text-sm font-medium">
                    Pending: {formatCurrency(pendingPayout, 'EUR')}
                  </div>
                )}
              </div>

              {payouts.length === 0 ? (
                <p className="text-text-secondary text-center py-8">
                  No payouts yet. Online booking revenue will be transferred weekly.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left py-3 px-4 text-sm font-medium text-text-secondary">Period</th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">Gross</th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">Platform Fee</th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">Net</th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payouts.slice(0, 10).map((payout) => (
                        <tr key={payout.id} className="border-b border-border last:border-0">
                          <td className="py-3 px-4">
                            <span className="text-sm text-text">
                              {formatShortDate(payout.week_start)} - {formatShortDate(payout.week_end)}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right text-sm text-text">
                            {formatCurrency(payout.amount_gross / 100, 'EUR')}
                          </td>
                          <td className="py-3 px-4 text-right text-sm text-text-secondary">
                            -{formatCurrency(payout.amount_platform_fee / 100, 'EUR')}
                          </td>
                          <td className="py-3 px-4 text-right text-sm font-medium text-text">
                            {formatCurrency(payout.amount_net / 100, 'EUR')}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span className={`inline-flex px-2 py-1 rounded text-xs font-medium ${
                              payout.status === 'PAID'
                                ? 'bg-secondary/10 text-secondary'
                                : payout.status === 'PENDING'
                                  ? 'bg-warning/10 text-warning'
                                  : 'bg-error/10 text-error'
                            }`}>
                              {payout.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {payouts.length > 10 && (
                    <p className="text-sm text-text-secondary text-center py-3">
                      Showing 10 of {payouts.length} payouts
                    </p>
                  )}
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
