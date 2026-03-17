import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import CustomSelect from '../ui/CustomSelect';
import Button from '../ui/Button';
import { PadelRacketIcon, TennisRacketIcon } from '../icons/SportIcons';
import { cn } from '../../utils/cn';
import type { Court, SportType } from '../../types';

interface CourtFormProps {
  isOpen: boolean;
  onClose: () => void;
  court?: Court | null;
  defaultSport?: SportType;
  onSubmit: (data: { name: string; type: 'INDOOR' | 'OUTDOOR'; sport?: SportType }) => Promise<void>;
}

export default function CourtForm({ isOpen, onClose, court, defaultSport, onSubmit }: CourtFormProps) {
  // Initialize state from props - component gets fresh instance via key prop
  const [name, setName] = useState(court?.name || '');
  const [type, setType] = useState<'INDOOR' | 'OUTDOOR'>(court?.type || 'INDOOR');
  const [sport, setSport] = useState<SportType>(court?.sport || defaultSport || 'PADEL');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isEditing = !!court;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Court name is required');
      return;
    }

    if (name.trim().length > 50) {
      setError('Court name must be 50 characters or less');
      return;
    }

    setLoading(true);

    try {
      // Only include sport when creating, not when editing
      await onSubmit({
        name: name.trim(),
        type,
        ...(isEditing ? {} : { sport }),
      });
      onClose();
    } catch (err) {
      setError('Failed to save court. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={court ? 'Edit Court' : 'Add Court'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Court Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Court 1"
          required
        />

        <div>
          <label className="block text-sm font-medium text-text mb-2">Sport</label>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setSport('PADEL')}
              disabled={isEditing}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 p-3 rounded-lg border-2 transition-all',
                sport === 'PADEL'
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-background text-text-secondary hover:border-primary/50',
                isEditing && 'opacity-60 cursor-not-allowed'
              )}
            >
              <PadelRacketIcon className="w-5 h-5" />
              <span className="font-medium">Padel</span>
            </button>
            <button
              type="button"
              onClick={() => setSport('TENNIS')}
              disabled={isEditing}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 p-3 rounded-lg border-2 transition-all',
                sport === 'TENNIS'
                  ? 'border-secondary bg-secondary/10 text-secondary'
                  : 'border-border bg-background text-text-secondary hover:border-secondary/50',
                isEditing && 'opacity-60 cursor-not-allowed'
              )}
            >
              <TennisRacketIcon className="w-5 h-5" />
              <span className="font-medium">Tennis</span>
            </button>
          </div>
          {isEditing ? (
            <p className="mt-2 text-xs text-text-tertiary">
              Sport type cannot be changed after creation
            </p>
          ) : (
            <div className="mt-2 flex items-start gap-2 p-2 bg-warning/10 rounded-md">
              <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" />
              <p className="text-xs text-warning">
                Sport type cannot be changed after the court is created. Please choose carefully.
              </p>
            </div>
          )}
        </div>

        <CustomSelect
          label="Environment"
          value={type}
          onChange={(v) => setType(v as 'INDOOR' | 'OUTDOOR')}
          options={[
            { value: 'INDOOR', label: '🏠 Indoor' },
            { value: 'OUTDOOR', label: '☀️ Outdoor' },
          ]}
        />

        {error && (
          <p className="text-sm text-error">{error}</p>
        )}

        <div className="flex gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="flex-1"
            loading={loading}
          >
            {court ? 'Save Changes' : 'Add Court'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
