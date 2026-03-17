import { AlertTriangle } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import type { RecurringBookingConflict } from '../../types';

interface RecurringConflictsModalProps {
  isOpen: boolean;
  conflicts: RecurringBookingConflict[];
  onClose: () => void;
  onConfirm: (skipDates: string[]) => void;
  loading?: boolean;
}

export default function RecurringConflictsModal({
  isOpen,
  conflicts,
  onClose,
  onConfirm,
  loading,
}: RecurringConflictsModalProps) {
  const handleConfirm = () => {
    // Skip all conflicting dates
    const skipDates = conflicts.map(c => c.date);
    onConfirm(skipDates);
  };

  const formatConflictDate = (dateStr: string) => {
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const footer = (
    <>
      <Button variant="outline" className="flex-1" onClick={onClose} disabled={loading}>
        Cancel
      </Button>
      <Button className="flex-1" onClick={handleConfirm} loading={loading}>
        Skip Conflicts & Create
      </Button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Scheduling Conflicts"
      footer={footer}
      size="md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 p-3 bg-warning/10 rounded-lg">
          <AlertTriangle className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
          <p className="text-sm text-text">
            {conflicts.length} date{conflicts.length !== 1 ? 's' : ''} in this series
            {conflicts.length !== 1 ? ' have' : ' has'} conflicts with existing bookings.
            These dates will be skipped.
          </p>
        </div>

        <div className="max-h-64 overflow-y-auto space-y-2">
          {conflicts.map((conflict) => (
            <div
              key={conflict.date}
              className="flex items-center justify-between p-3 bg-background-secondary rounded-lg border border-border"
            >
              <div>
                <p className="text-sm font-medium text-text">
                  {formatConflictDate(conflict.date)}
                </p>
                <p className="text-xs text-text-secondary">
                  {conflict.reason}
                  {conflict.existing_booking && ` - ${conflict.existing_booking}`}
                </p>
              </div>
              <span className="text-xs font-medium text-warning bg-warning/10 px-2 py-1 rounded">
                Skip
              </span>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
