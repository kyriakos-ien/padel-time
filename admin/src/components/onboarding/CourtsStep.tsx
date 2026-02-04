import { useState } from 'react';
import { Plus, Trash2, AlertTriangle } from 'lucide-react';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import { PadelRacketIcon, TennisRacketIcon } from '../icons/SportIcons';
import type { OnboardingCourt, SportType, CourtType } from '../../types';

const SPORT_OPTIONS = [
  { value: 'PADEL', label: 'Padel' },
  { value: 'TENNIS', label: 'Tennis' },
];

const TYPE_OPTIONS = [
  { value: 'INDOOR', label: 'Indoor' },
  { value: 'OUTDOOR', label: 'Outdoor' },
];

interface CourtsStepProps {
  data: OnboardingCourt[];
  onUpdate: (data: OnboardingCourt[]) => void;
  onNext: () => void;
  onBack: () => void;
}

export default function CourtsStep({ data, onUpdate, onNext, onBack }: CourtsStepProps) {
  const [courts, setCourts] = useState<OnboardingCourt[]>(data);
  const [newCourt, setNewCourt] = useState<OnboardingCourt>({
    name: '',
    type: 'INDOOR',
    sport: 'PADEL',
  });
  const [error, setError] = useState('');

  const handleAddCourt = () => {
    if (!newCourt.name.trim()) {
      setError('Court name is required');
      return;
    }

    const updated = [...courts, { ...newCourt }];
    setCourts(updated);
    onUpdate(updated);
    setNewCourt((prev) => ({ ...prev, name: '' }));
    setError('');
  };

  const handleRemoveCourt = (index: number) => {
    const updated = courts.filter((_, i) => i !== index);
    setCourts(updated);
    onUpdate(updated);
  };

  const handleNext = () => {
    if (courts.length === 0) {
      setError('Please add at least one court');
      return;
    }
    onNext();
  };

  const formatSport = (sport: string) => sport.charAt(0) + sport.slice(1).toLowerCase();

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-text mb-2">Add Courts</h2>
      <p className="text-text-secondary mb-6">Add your courts - you need at least one to continue</p>

      {/* Existing courts */}
      {courts.length > 0 && (
        <div className="space-y-3 mb-6">
          {courts.map((court, index) => (
            <Card key={index} className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {court.sport === 'PADEL' ? (
                  <PadelRacketIcon size={28} className="text-primary" />
                ) : (
                  <TennisRacketIcon size={28} className="text-secondary" />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-text">{court.name}</span>
                    <Badge variant={court.sport === 'PADEL' ? 'primary' : 'success'}>
                      {formatSport(court.sport)}
                    </Badge>
                    <Badge variant={court.type === 'INDOOR' ? 'default' : 'warning'}>
                      {court.type === 'INDOOR' ? 'Indoor' : 'Outdoor'}
                    </Badge>
                  </div>
                </div>
              </div>
              <button
                onClick={() => handleRemoveCourt(index)}
                className="p-2 text-text-secondary hover:text-error hover:bg-error/10 rounded-lg transition-colors"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </Card>
          ))}
        </div>
      )}

      {/* Add new court form */}
      <Card className="bg-background-secondary">
        <h3 className="font-medium text-text mb-4">Add a Court</h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <Input
            label="Court Name"
            value={newCourt.name}
            onChange={(e) => setNewCourt({ ...newCourt, name: e.target.value })}
            placeholder="e.g., Court 1"
            error={error && !newCourt.name ? error : undefined}
          />

          <Select
            label="Sport"
            options={SPORT_OPTIONS}
            value={newCourt.sport}
            onChange={(e) => setNewCourt({ ...newCourt, sport: e.target.value as SportType })}
          />

          <Select
            label="Type"
            options={TYPE_OPTIONS}
            value={newCourt.type}
            onChange={(e) => setNewCourt({ ...newCourt, type: e.target.value as CourtType })}
          />
        </div>

        <div className="flex items-start gap-2 p-3 bg-warning/10 rounded-md mb-4">
          <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" />
          <p className="text-xs text-warning">
            Sport type cannot be changed after the court is created. Choose carefully.
          </p>
        </div>

        <Button onClick={handleAddCourt} variant="outline" className="w-full">
          <Plus className="w-4 h-4 mr-2" />
          Add Court
        </Button>
      </Card>

      {error && courts.length === 0 && (
        <p className="mt-4 text-sm text-error text-center">{error}</p>
      )}

      <div className="flex justify-between mt-8">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={handleNext} size="lg">
          Next: Set Pricing
        </Button>
      </div>
    </div>
  );
}
