import { useState, useEffect, useMemo } from 'react';
import { Plus } from 'lucide-react';
import Header from '../components/layout/Header';
import CourtCard from '../components/courts/CourtCard';
import CourtForm from '../components/courts/CourtForm';
import Button from '../components/ui/Button';
import { PadelRacketIcon, TennisRacketIcon } from '../components/icons/SportIcons';
import { cn } from '../utils/cn';
import { useAuthStore } from '../store/auth';
import { useClubDataStore } from '../store/clubData';
import { getCourts, createCourt, updateCourt, deleteCourt } from '../api/courts';
import type { Court, SportType } from '../types';

type SportFilter = 'ALL' | 'PADEL' | 'TENNIS';

export default function CourtsPage() {
  const { club } = useAuthStore();
  const { updateCourtsCache } = useClubDataStore();
  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCourt, setEditingCourt] = useState<Court | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [sportFilter, setSportFilter] = useState<SportFilter>('ALL');
  const [showInactive, setShowInactive] = useState(false);

  // Filter courts based on sport and active status
  const filteredCourts = useMemo(() => {
    return courts.filter(court => {
      // Filter by sport
      if (sportFilter !== 'ALL' && court.sport !== sportFilter) {
        return false;
      }
      // Filter by active status
      if (!showInactive && !court.is_active) {
        return false;
      }
      return true;
    });
  }, [courts, sportFilter, showInactive]);

  // Count inactive courts for the toggle label
  const inactiveCount = useMemo(() => {
    return courts.filter(c => !c.is_active).length;
  }, [courts]);

  useEffect(() => {
    if (club) {
      loadCourts();
    }
  }, [club]);

  const loadCourts = async () => {
    if (!club) return;
    setLoading(true);

    try {
      const data = await getCourts(club.id);
      setCourts(data);
    } catch (error) {
      // Mock data for demo
      setCourts([
        { id: '1', club_id: club.id, name: 'Court 1', type: 'INDOOR', sport: 'PADEL', is_active: true, created_at: '', updated_at: '' },
        { id: '2', club_id: club.id, name: 'Court 2', type: 'OUTDOOR', sport: 'PADEL', is_active: true, created_at: '', updated_at: '' },
        { id: '3', club_id: club.id, name: 'Tennis Court', type: 'OUTDOOR', sport: 'TENNIS', is_active: true, created_at: '', updated_at: '' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (data: { name: string; type: 'INDOOR' | 'OUTDOOR'; sport?: SportType }) => {
    if (!club || !data.sport) return;

    try {
      await createCourt(club.id, { name: data.name, type: data.type, sport: data.sport });
      const updatedCourts = await getCourts(club.id);
      setCourts(updatedCourts);
      updateCourtsCache(updatedCourts);
    } catch (error) {
      // For demo, add to local state
      const newCourt: Court = {
        id: `c${Date.now()}`,
        club_id: club.id,
        name: data.name,
        type: data.type,
        sport: data.sport,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const updatedCourts = [...courts, newCourt];
      setCourts(updatedCourts);
      updateCourtsCache(updatedCourts);
    }
  };

  const handleUpdate = async (data: { name: string; type: 'INDOOR' | 'OUTDOOR'; sport?: SportType }) => {
    if (!editingCourt || !club) return;

    try {
      // Don't send sport when updating - it can't be changed
      await updateCourt(editingCourt.id, { name: data.name, type: data.type });
      const updatedCourts = await getCourts(club.id);
      setCourts(updatedCourts);
      updateCourtsCache(updatedCourts);
    } catch (error) {
      // For demo, update local state (preserve sport)
      const updatedCourts = courts.map((c) =>
        c.id === editingCourt.id
          ? { ...c, name: data.name, type: data.type }
          : c
      );
      setCourts(updatedCourts);
      updateCourtsCache(updatedCourts);
    }

    setEditingCourt(null);
  };

  const handleDelete = async (courtId: string) => {
    if (!window.confirm('Are you sure you want to delete this court?')) return;
    if (!club) return;

    try {
      await deleteCourt(courtId);
      const updatedCourts = await getCourts(club.id);
      setCourts(updatedCourts);
      updateCourtsCache(updatedCourts);
    } catch (error) {
      // For demo, remove from local state
      const updatedCourts = courts.filter((c) => c.id !== courtId);
      setCourts(updatedCourts);
      updateCourtsCache(updatedCourts);
    }
  };

  const handleEdit = (court: Court) => {
    setFormKey(k => k + 1);
    setEditingCourt(court);
    setFormOpen(true);
  };

  const handleFormClose = () => {
    setFormOpen(false);
    setEditingCourt(null);
  };

  return (
    <div className="h-full">
      <Header title="Courts" />

      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <p className="text-text-secondary">
            Manage your courts
          </p>
          <Button onClick={() => { setFormKey(k => k + 1); setFormOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" />
            Add Court
          </Button>
        </div>

        {/* Filters */}
        {courts.length > 0 && (
          <div className="flex items-center justify-between mb-4">
            {/* Sport Filter */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSportFilter('ALL')}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
                  sportFilter === 'ALL'
                    ? 'bg-primary text-white'
                    : 'bg-background-secondary text-text-secondary hover:bg-primary/10'
                )}
              >
                All
              </button>
              <button
                onClick={() => setSportFilter('PADEL')}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5',
                  sportFilter === 'PADEL'
                    ? 'bg-primary text-white'
                    : 'bg-background-secondary text-text-secondary hover:bg-primary/10'
                )}
              >
                <PadelRacketIcon className="w-4 h-4" />
                Padel
              </button>
              <button
                onClick={() => setSportFilter('TENNIS')}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5',
                  sportFilter === 'TENNIS'
                    ? 'bg-secondary text-white'
                    : 'bg-background-secondary text-text-secondary hover:bg-secondary/10'
                )}
              >
                <TennisRacketIcon className="w-4 h-4" />
                Tennis
              </button>
            </div>

            {/* Show Inactive Toggle */}
            {inactiveCount > 0 && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showInactive}
                  onChange={(e) => setShowInactive(e.target.checked)}
                  className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
                />
                <span className="text-sm text-text-secondary">
                  Show inactive ({inactiveCount})
                </span>
              </label>
            )}
          </div>
        )}

        {loading ? (
          <p className="text-text-secondary">Loading...</p>
        ) : courts.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-text-secondary mb-4">No courts yet</p>
            <Button onClick={() => { setFormKey(k => k + 1); setFormOpen(true); }}>
              <Plus className="w-4 h-4 mr-2" />
              Add Your First Court
            </Button>
          </div>
        ) : filteredCourts.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-text-secondary">No courts match the current filters</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredCourts.map((court) => (
              <CourtCard
                key={court.id}
                court={court}
                onEdit={() => handleEdit(court)}
                onDelete={() => handleDelete(court.id)}
              />
            ))}
          </div>
        )}
      </div>

      <CourtForm
        key={formKey}
        isOpen={formOpen}
        onClose={handleFormClose}
        court={editingCourt}
        defaultSport={sportFilter !== 'ALL' ? sportFilter : undefined}
        onSubmit={editingCourt ? handleUpdate : handleCreate}
      />
    </div>
  );
}
