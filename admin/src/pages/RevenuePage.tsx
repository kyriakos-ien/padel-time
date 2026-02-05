import { useState, useEffect, useMemo } from 'react';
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
import { getRevenue, getPayouts, exportRevenueCSV } from '../api/revenue';
import type { DetailedRevenueStats, Payout } from '../types';

// ---- DUMMY DATA (remove when backend is connected) ----
const USE_DUMMY_DATA = true;

function generateDummyStats(): DetailedRevenueStats {
  const today = new Date();
  const daily: DetailedRevenueStats['daily_breakdown'] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
    const base = isWeekend ? 320 : 180;
    const variance = Math.floor(Math.random() * 120) - 40;
    const revenue = Math.max(40, base + variance);
    const bookings = Math.round(revenue / 35);
    daily.push({
      date: d.toISOString().split('T')[0],
      revenue,
      bookings,
    });
  }

  const totalRevenue = daily.reduce((s, d) => s + d.revenue, 0);
  const totalBookings = daily.reduce((s, d) => s + d.bookings, 0);
  const onlineRevenue = Math.round(totalRevenue * 0.65);
  const manualRevenue = totalRevenue - onlineRevenue;
  const onlineBookings = Math.round(totalBookings * 0.6);
  const manualBookings = totalBookings - onlineBookings;

  return {
    total_bookings: totalBookings + 8,
    total_revenue: totalRevenue,
    confirmed_bookings: totalBookings,
    cancelled_bookings: 8,
    currency: 'EUR',
    revenue_by_type: { online: onlineRevenue, manual: manualRevenue },
    bookings_by_type: { online: onlineBookings, manual: manualBookings },
    previous_period: {
      total_revenue: Math.round(totalRevenue * 0.82),
      total_bookings: Math.round(totalBookings * 0.88),
    },
    daily_breakdown: daily,
    hourly_breakdown: [
      { hour: 7, revenue: 120, bookings: 4 },
      { hour: 8, revenue: 280, bookings: 8 },
      { hour: 9, revenue: 520, bookings: 15 },
      { hour: 10, revenue: 680, bookings: 19 },
      { hour: 11, revenue: 450, bookings: 13 },
      { hour: 12, revenue: 310, bookings: 9 },
      { hour: 13, revenue: 220, bookings: 6 },
      { hour: 14, revenue: 350, bookings: 10 },
      { hour: 15, revenue: 420, bookings: 12 },
      { hour: 16, revenue: 580, bookings: 17 },
      { hour: 17, revenue: 750, bookings: 22 },
      { hour: 18, revenue: 890, bookings: 26 },
      { hour: 19, revenue: 820, bookings: 24 },
      { hour: 20, revenue: 640, bookings: 18 },
      { hour: 21, revenue: 380, bookings: 11 },
      { hour: 22, revenue: 150, bookings: 4 },
    ],
    weekday_breakdown: [
      { weekday: 0, revenue: 980, bookings: 28 },
      { weekday: 1, revenue: 620, bookings: 18 },
      { weekday: 2, revenue: 710, bookings: 20 },
      { weekday: 3, revenue: 680, bookings: 19 },
      { weekday: 4, revenue: 750, bookings: 22 },
      { weekday: 5, revenue: 890, bookings: 26 },
      { weekday: 6, revenue: 1120, bookings: 32 },
    ],
  };
}

const DUMMY_PAYOUTS: Payout[] = [
  {
    id: 'p1',
    club_id: 'c1',
    week_start: '2026-01-26',
    week_end: '2026-02-01',
    amount_gross: 1840,
    amount_platform_fee: 184,
    amount_net: 1656,
    status: 'PENDING',
    stripe_transfer_id: null,
    created_at: '2026-02-02T00:00:00Z',
  },
  {
    id: 'p2',
    club_id: 'c1',
    week_start: '2026-01-19',
    week_end: '2026-01-25',
    amount_gross: 1560,
    amount_platform_fee: 156,
    amount_net: 1404,
    status: 'PAID',
    stripe_transfer_id: 'tr_abc123',
    created_at: '2026-01-26T00:00:00Z',
  },
  {
    id: 'p3',
    club_id: 'c1',
    week_start: '2026-01-12',
    week_end: '2026-01-18',
    amount_gross: 1720,
    amount_platform_fee: 172,
    amount_net: 1548,
    status: 'PAID',
    stripe_transfer_id: 'tr_def456',
    created_at: '2026-01-19T00:00:00Z',
  },
  {
    id: 'p4',
    club_id: 'c1',
    week_start: '2026-01-05',
    week_end: '2026-01-11',
    amount_gross: 1380,
    amount_platform_fee: 138,
    amount_net: 1242,
    status: 'PAID',
    stripe_transfer_id: 'tr_ghi789',
    created_at: '2026-01-12T00:00:00Z',
  },
  {
    id: 'p5',
    club_id: 'c1',
    week_start: '2025-12-29',
    week_end: '2026-01-04',
    amount_gross: 920,
    amount_platform_fee: 92,
    amount_net: 828,
    status: 'PAID',
    stripe_transfer_id: 'tr_jkl012',
    created_at: '2026-01-05T00:00:00Z',
  },
  {
    id: 'p6',
    club_id: 'c1',
    week_start: '2025-12-22',
    week_end: '2025-12-28',
    amount_gross: 1100,
    amount_platform_fee: 110,
    amount_net: 990,
    status: 'PAID',
    stripe_transfer_id: 'tr_mno345',
    created_at: '2025-12-29T00:00:00Z',
  },
];
// ---- END DUMMY DATA ----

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
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
  }).format(amount);
}

function formatPercentChange(current: number, previous: number): string {
  if (previous === 0) return current > 0 ? '+100%' : '0%';
  const change = ((current - previous) / previous) * 100;
  const sign = change >= 0 ? '+' : '';
  return `${sign}${change.toFixed(1)}%`;
}

export default function RevenuePage() {
  const { club, user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DetailedRevenueStats | null>(null);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [preset, setPreset] = useState<DatePreset>('month');
  const [showPresetDropdown, setShowPresetDropdown] = useState(false);

  // Check if user is owner (revenue is owner-only)
  const isOwner = user?.role === 'ADMIN' || club?.owner_user_id === user?.id;

  const dateRange = useMemo(() => getDateRange(preset), [preset]);

  useEffect(() => {
    if ((club || USE_DUMMY_DATA) && isOwner) {
      loadData();
    }
  }, [club, dateRange, isOwner]);

  const loadData = async () => {
    if (!club) return;
    setLoading(true);

    try {
      if (USE_DUMMY_DATA) {
        // Simulate network delay
        await new Promise((r) => setTimeout(r, 500));
        setStats(generateDummyStats());
        setPayouts(DUMMY_PAYOUTS);
      } else {
        const [revenueData, payoutsData] = await Promise.all([
          getRevenue(club.id, { ...dateRange, detailed: true }),
          getPayouts(club.id),
        ]);
        setStats(revenueData);
        setPayouts(payoutsData);
      }
    } catch {
      toast.error('Failed to load revenue data');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    if (!stats) return;
    exportRevenueCSV(stats, payouts, dateRange);
    toast.success('Report exported successfully');
  };

  const revenueChange = useMemo(() => {
    if (!stats?.previous_period) return null;
    return {
      revenue: formatPercentChange(stats.total_revenue, stats.previous_period.total_revenue),
      bookings: formatPercentChange(
        stats.confirmed_bookings,
        stats.previous_period.total_bookings
      ),
      isRevenueUp: stats.total_revenue >= (stats.previous_period.total_revenue || 0),
      isBookingsUp: stats.confirmed_bookings >= (stats.previous_period.total_bookings || 0),
    };
  }, [stats]);

  // Prepare chart data
  const dailyChartData = useMemo(() => {
    if (!stats) return [];
    return stats.daily_breakdown.map((d) => ({
      date: new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      revenue: d.revenue,
      bookings: d.bookings,
    }));
  }, [stats]);

  const weekdayChartData = useMemo(() => {
    if (!stats) return [];
    return stats.weekday_breakdown.map((d) => ({
      day: WEEKDAY_NAMES[d.weekday],
      revenue: d.revenue,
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
        revenue: h.revenue,
      }));
  }, [stats]);

  // Calculate pending payouts
  const pendingPayout = useMemo(() => {
    return payouts.filter((p) => p.status === 'PENDING').reduce((acc, p) => acc + p.amount_net, 0);
  }, [payouts]);

  // Access denied for non-owners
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
              {/* Total Revenue */}
              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-text-secondary mb-1">Total Revenue</p>
                    <p className="text-2xl font-bold text-text">
                      {formatCurrency(stats.total_revenue, stats.currency)}
                    </p>
                    {revenueChange && (
                      <p
                        className={`text-sm mt-1 flex items-center gap-1 ${
                          revenueChange.isRevenueUp ? 'text-secondary' : 'text-error'
                        }`}
                      >
                        {revenueChange.isRevenueUp ? (
                          <TrendingUp className="w-4 h-4" />
                        ) : (
                          <TrendingDown className="w-4 h-4" />
                        )}
                        {revenueChange.revenue} vs prev. period
                      </p>
                    )}
                  </div>
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                    <DollarSign className="w-5 h-5 text-primary" />
                  </div>
                </div>
              </Card>

              {/* Total Bookings */}
              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-text-secondary mb-1">Total Bookings</p>
                    <p className="text-2xl font-bold text-text">{stats.confirmed_bookings}</p>
                    {revenueChange && (
                      <p
                        className={`text-sm mt-1 flex items-center gap-1 ${
                          revenueChange.isBookingsUp ? 'text-secondary' : 'text-error'
                        }`}
                      >
                        {revenueChange.isBookingsUp ? (
                          <TrendingUp className="w-4 h-4" />
                        ) : (
                          <TrendingDown className="w-4 h-4" />
                        )}
                        {revenueChange.bookings} vs prev. period
                      </p>
                    )}
                  </div>
                  <div className="w-10 h-10 bg-secondary/10 rounded-lg flex items-center justify-center">
                    <Users className="w-5 h-5 text-secondary" />
                  </div>
                </div>
              </Card>

              {/* Online Revenue */}
              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-text-secondary mb-1">Online Bookings</p>
                    <p className="text-2xl font-bold text-text">
                      {formatCurrency(stats.revenue_by_type.online, stats.currency)}
                    </p>
                    <p className="text-sm text-text-tertiary mt-1">
                      {stats.bookings_by_type.online} bookings
                    </p>
                  </div>
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-blue-600" />
                  </div>
                </div>
              </Card>

              {/* Manual Revenue */}
              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-text-secondary mb-1">Walk-in Bookings</p>
                    <p className="text-2xl font-bold text-text">
                      {formatCurrency(stats.revenue_by_type.manual, stats.currency)}
                    </p>
                    <p className="text-sm text-text-tertiary mt-1">
                      {stats.bookings_by_type.manual} bookings
                    </p>
                  </div>
                  <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-600" />
                  </div>
                </div>
              </Card>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              {/* Revenue Over Time */}
              <Card>
                <h3 className="text-lg font-semibold text-text mb-4">Revenue Over Time</h3>
                {dailyChartData.length > 0 ? (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={dailyChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 12 }}
                          stroke="#6b7280"
                        />
                        <YAxis
                          tick={{ fontSize: 12 }}
                          stroke="#6b7280"
                          tickFormatter={(v) => `${stats.currency === 'EUR' ? '€' : '$'}${v}`}
                        />
                        <Tooltip
                          formatter={(value) =>
                            typeof value === 'number'
                              ? formatCurrency(value, stats.currency)
                              : value
                          }
                        />
                        <Line
                          type="monotone"
                          dataKey="revenue"
                          stroke="#3b82f6"
                          strokeWidth={2}
                          dot={{ fill: '#3b82f6', strokeWidth: 2 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-64 flex items-center justify-center text-text-tertiary">
                    No data for this period
                  </div>
                )}
              </Card>

              {/* Revenue by Day of Week */}
              <Card>
                <h3 className="text-lg font-semibold text-text mb-4">Revenue by Day of Week</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weekdayChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="#6b7280" />
                      <YAxis
                        tick={{ fontSize: 12 }}
                        stroke="#6b7280"
                        tickFormatter={(v) => `${stats.currency === 'EUR' ? '€' : '$'}${v}`}
                      />
                      <Tooltip
                        formatter={(value) =>
                          typeof value === 'number'
                            ? formatCurrency(value, stats.currency)
                            : value
                        }
                      />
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
                      <Bar
                        dataKey="bookings"
                        fill="#10b981"
                        radius={[4, 4, 0, 0]}
                        name="Bookings"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-text-tertiary">
                  No bookings data for this period
                </div>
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
                        <th className="text-left py-3 px-4 text-sm font-medium text-text-secondary">
                          Period
                        </th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">
                          Gross
                        </th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">
                          Platform Fee
                        </th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">
                          Net
                        </th>
                        <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {payouts.slice(0, 10).map((payout) => (
                        <tr key={payout.id} className="border-b border-border last:border-0">
                          <td className="py-3 px-4">
                            <span className="text-sm text-text">
                              {new Date(payout.week_start).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                              })}{' '}
                              -{' '}
                              {new Date(payout.week_end).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right text-sm text-text">
                            {formatCurrency(payout.amount_gross, 'EUR')}
                          </td>
                          <td className="py-3 px-4 text-right text-sm text-text-secondary">
                            -{formatCurrency(payout.amount_platform_fee, 'EUR')}
                          </td>
                          <td className="py-3 px-4 text-right text-sm font-medium text-text">
                            {formatCurrency(payout.amount_net, 'EUR')}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span
                              className={`inline-flex px-2 py-1 rounded text-xs font-medium ${
                                payout.status === 'PAID'
                                  ? 'bg-secondary/10 text-secondary'
                                  : payout.status === 'PENDING'
                                    ? 'bg-warning/10 text-warning'
                                    : 'bg-error/10 text-error'
                              }`}
                            >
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
