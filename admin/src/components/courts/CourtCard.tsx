import { Edit2, Trash2 } from 'lucide-react';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import Tooltip from '../ui/Tooltip';
import { PadelRacketIcon, TennisRacketIcon } from '../icons/SportIcons';
import type { Court } from '../../types';

interface CourtCardProps {
  court: Court;
  onEdit: () => void;
  onDelete: () => void;
}

export default function CourtCard({ court, onEdit, onDelete }: CourtCardProps) {
  const getSportColor = () => {
    return court.sport === 'PADEL' ? 'bg-primary/10 text-primary' : 'bg-secondary/10 text-secondary';
  };

  const formatSport = (sport: string) => {
    return sport.charAt(0) + sport.slice(1).toLowerCase();
  };

  return (
    <Card className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${getSportColor()}`}>
          {court.sport === 'PADEL' ? (
            <PadelRacketIcon className="w-6 h-6" />
          ) : (
            <TennisRacketIcon className="w-6 h-6" />
          )}
        </div>
        <div>
          <h3 className="font-semibold text-text">{court.name}</h3>
          <div className="flex items-center gap-2 flex-wrap mt-1">
            <Badge variant={court.sport === 'PADEL' ? 'primary' : 'success'}>
              {formatSport(court.sport)}
            </Badge>
            <Badge variant={court.type === 'INDOOR' ? 'default' : 'warning'}>
              {court.type === 'INDOOR' ? 'Indoor' : 'Outdoor'}
            </Badge>
            {!court.is_active && (
              <Badge variant="error">Inactive</Badge>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Tooltip content="Edit court">
          <button
            onClick={onEdit}
            className="p-2 text-text-secondary hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
            aria-label="Edit court"
          >
            <Edit2 className="w-5 h-5" />
          </button>
        </Tooltip>
        <Tooltip content="Delete court">
          <button
            onClick={onDelete}
            className="p-2 text-text-secondary hover:text-error hover:bg-error/10 rounded-lg transition-colors"
            aria-label="Delete court"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </Tooltip>
      </div>
    </Card>
  );
}
