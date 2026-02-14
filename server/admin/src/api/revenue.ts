import api from './client';
import type { DetailedRevenueStats, Payout } from '../types';

export interface RevenueParams {
  from: string;
  to: string;
  detailed?: boolean;
}

export async function getRevenue(
  clubId: string,
  params: RevenueParams
): Promise<DetailedRevenueStats> {
  const { data } = await api.get<DetailedRevenueStats>(
    `/club-owner/clubs/${clubId}/revenue`,
    {
      params: {
        from: params.from,
        to: params.to,
        detailed: params.detailed ?? true,
      },
    }
  );
  return data;
}

export async function getPayouts(clubId: string): Promise<Payout[]> {
  const { data } = await api.get<Payout[]>(`/club-owner/clubs/${clubId}/payouts`);
  return data;
}

export function exportRevenueCSV(
  stats: DetailedRevenueStats,
  payouts: Payout[],
  dateRange: { from: string; to: string }
): void {
  const rows: string[] = [];

  // Header
  rows.push('PadelTime Revenue Report');
  rows.push(`Period: ${dateRange.from} to ${dateRange.to}`);
  rows.push('');

  // Summary (amounts are in cents, convert to currency units)
  rows.push('SUMMARY');
  rows.push(`Total Revenue,${(stats.total_revenue / 100).toFixed(2)} ${stats.currency}`);
  rows.push(`Total Bookings,${stats.confirmed_bookings}`);
  rows.push(`Online Revenue,${(stats.revenue_by_type.online / 100).toFixed(2)} ${stats.currency}`);
  rows.push(`Manual Revenue,${(stats.revenue_by_type.manual / 100).toFixed(2)} ${stats.currency}`);
  rows.push(`Online Bookings,${stats.bookings_by_type.online}`);
  rows.push(`Manual Bookings,${stats.bookings_by_type.manual}`);
  rows.push('');

  // Daily breakdown
  if (stats.daily_breakdown.length > 0) {
    rows.push('DAILY BREAKDOWN');
    rows.push('Date,Revenue,Bookings');
    for (const day of stats.daily_breakdown) {
      rows.push(`${day.date},${(day.revenue / 100).toFixed(2)},${day.bookings}`);
    }
    rows.push('');
  }

  // Weekday breakdown
  const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  rows.push('WEEKDAY BREAKDOWN');
  rows.push('Day,Revenue,Bookings');
  for (const wd of stats.weekday_breakdown) {
    rows.push(`${weekdayNames[wd.weekday]},${(wd.revenue / 100).toFixed(2)},${wd.bookings}`);
  }
  rows.push('');

  // Hourly breakdown
  rows.push('HOURLY BREAKDOWN');
  rows.push('Hour,Revenue,Bookings');
  for (const hr of stats.hourly_breakdown) {
    const hourStr = `${hr.hour.toString().padStart(2, '0')}:00`;
    rows.push(`${hourStr},${(hr.revenue / 100).toFixed(2)},${hr.bookings}`);
  }
  rows.push('');

  // Payouts
  if (payouts.length > 0) {
    rows.push('PAYOUT HISTORY');
    rows.push('Week Start,Week End,Gross,Platform Fee,Net,Status');
    for (const payout of payouts) {
      rows.push(
        `${payout.week_start},${payout.week_end},${(payout.amount_gross / 100).toFixed(2)},${(payout.amount_platform_fee / 100).toFixed(2)},${(payout.amount_net / 100).toFixed(2)},${payout.status}`
      );
    }
  }

  // Create and download file
  const csvContent = rows.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute(
    'download',
    `revenue-report-${dateRange.from}-to-${dateRange.to}.csv`
  );
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
