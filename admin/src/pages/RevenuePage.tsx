import { useMemo } from 'react';
import { DollarSign, Download } from 'lucide-react';
import Header from '../components/layout/Header';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { useAuthStore } from '../store/auth';
import { toast } from '../store/toast';
import { usePayouts } from '../hooks/queries';
import { formatShortDate } from '../utils/date';

function formatCurrency(amount: number, currency: string = 'EUR'): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount / 100);
}

export default function RevenuePage() {
  const { club, user } = useAuthStore();
  const isOwner = user?.role === 'ADMIN' || club?.owner_user_id === user?.id;

  const { data: payoutsData, isLoading } = usePayouts(club?.id, isOwner);
  const payouts = payoutsData ?? [];

  const pendingPayout = useMemo(() => {
    return payouts.filter((p) => p.status === 'PENDING').reduce((acc, p) => acc + p.amount_net, 0) / 100;
  }, [payouts]);

  const handleExportCSV = () => {
    if (payouts.length === 0) return;

    const headers = ['Period Start', 'Period End', 'Gross', 'Platform Fee', 'Net', 'Status'];
    const rows = payouts.map((p) => [
      formatShortDate(p.week_start),
      formatShortDate(p.week_end),
      (p.amount_gross / 100).toFixed(2),
      (p.amount_platform_fee / 100).toFixed(2),
      (p.amount_net / 100).toFixed(2),
      p.status,
    ]);

    const csv = [headers, ...rows].map((row) => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payouts-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Payouts exported successfully');
  };

  if (!isOwner) {
    return (
      <div className="h-full overflow-auto">
        <Header title="Payouts" />
        <div className="p-6">
          <Card className="text-center py-12">
            <DollarSign className="w-12 h-12 text-text-tertiary mx-auto mb-4" />
            <h2 className="text-lg font-semibold text-text mb-2">Access Restricted</h2>
            <p className="text-text-secondary">
              Payout information is only available to club owners.
            </p>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <Header title="Payouts" />

      <div className="p-6 max-w-5xl">
        {/* Header with export */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-text-secondary">
              Online booking revenue is transferred weekly after platform fees.
            </p>
          </div>
          <Button onClick={handleExportCSV} variant="outline" disabled={payouts.length === 0}>
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
        </div>

        {isLoading ? (
          <Card>
            <div className="text-center py-12 text-text-secondary">Loading payouts...</div>
          </Card>
        ) : (
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-text">Payout History</h3>
              {pendingPayout > 0 && (
                <div className="px-3 py-1 bg-warning/10 text-warning rounded-full text-sm font-medium">
                  Pending: {formatCurrency(pendingPayout * 100, 'EUR')}
                </div>
              )}
            </div>

            {payouts.length === 0 ? (
              <div className="text-center py-12">
                <DollarSign className="w-12 h-12 text-text-tertiary mx-auto mb-4" />
                <p className="text-text-secondary mb-2">No payouts yet</p>
                <p className="text-sm text-text-tertiary">
                  Once you receive online bookings, payouts will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-4 text-sm font-medium text-text-secondary">Period</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">Gross</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">Platform Fee (10%)</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">Net</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.map((payout) => (
                      <tr key={payout.id} className="border-b border-border last:border-0 hover:bg-background-secondary">
                        <td className="py-3 px-4">
                          <span className="text-sm text-text">
                            {formatShortDate(payout.week_start)} - {formatShortDate(payout.week_end)}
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
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
