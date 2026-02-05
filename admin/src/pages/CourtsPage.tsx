import { useState, useEffect, useMemo } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Header from '../components/layout/Header';
import CourtCard from '../components/courts/CourtCard';
import CourtForm from '../components/courts/CourtForm';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { PadelRacketIcon, TennisRacketIcon } from '../components/icons/SportIcons';
import { cn } from '../utils/cn';
import { useAuthStore } from '../store/auth';
import { useClubDataStore } from '../store/clubData';
import { getCourts, createCourt, updateCourt, deleteCourt } from '../api/courts';
import { toast } from '../store/toast';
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
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [courtToDelete, setCourtToDelete] = useState<Court | null>(null);
  const [deleting, setDeleting] = useState(false);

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
    } catch {
      toast.error('Failed to load courts');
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
      toast.success(`Court "${data.name}" created`);
    } catch {
      toast.error('Failed to create court');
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
      toast.success('Court updated');
    } catch {
      toast.error('Failed to update court');
    }

    setEditingCourt(null);
  };

  const handleDeleteClick = (court: Court) => {
    setCourtToDelete(court);
    setDeleteModalOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!courtToDelete || !club) return;

    setDeleting(true);
    try {
      await deleteCourt(courtToDelete.id);
      const updatedCourts = await getCourts(club.id);
      setCourts(updatedCourts);
      updateCourtsCache(updatedCourts);
      toast.success('Court deleted');
      setDeleteModalOpen(false);
      setCourtToDelete(null);
    } catch {
      toast.error('Failed to delete court');
    } finally {
      setDeleting(false);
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
                onDelete={() => handleDeleteClick(court)}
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

      <Modal
        isOpen={deleteModalOpen}
        onClose={() => { setDeleteModalOpen(false); setCourtToDelete(null); }}
        title="Delete Court"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-text-secondary">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-text">{courtToDelete?.name}</span>?
            This action cannot be undone and will remove all associated bookings.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => { setDeleteModalOpen(false); setCourtToDelete(null); }}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDeleteConfirm} loading={deleting}>
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
