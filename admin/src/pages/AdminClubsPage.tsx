import { useState, useMemo } from 'react';
import { Search, Edit2, ChevronLeft, ChevronRight, Power, Building2 } from 'lucide-react';
import { useDebounce } from '../hooks/useDebounce';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import Tooltip from '../components/ui/Tooltip';
import { toast } from '../store/toast';
import { useAdminClubs } from '../hooks/queries';
import { useAdminUpdateClub } from '../hooks/mutations';
import type { AdminClub } from '../types';

// ---- DUMMY DATA (remove when backend is connected) ----
const USE_DUMMY_DATA = import.meta.env.DEV && !import.meta.env.VITE_API_URL;

function generateDummyClubs(): AdminClub[] {
  const clubNames = ['Club Padel Barcelona', 'Madrid Padel Center', 'Valencia Sports', 'Sevilla Racket Club', 'Bilbao Padel', 'Malaga Beach Padel', 'Alicante Padel Hub', 'Zaragoza Sports', 'Palma Padel Club', 'Granada Indoor Padel', 'San Sebastian Padel', 'Cadiz Beach Sports', 'Murcia Padel Arena', 'Vigo Sports Center', 'Cordoba Padel Club'];
  const cities = ['Barcelona', 'Madrid', 'Valencia', 'Sevilla', 'Bilbao', 'Malaga', 'Alicante', 'Zaragoza', 'Palma', 'Granada', 'San Sebastian', 'Cadiz', 'Murcia', 'Vigo', 'Cordoba'];
  const ownerFirstNames = ['Carlos', 'Maria', 'Juan', 'Elena', 'Pedro', 'Ana', 'Luis', 'Sofia', 'Diego', 'Laura', 'Pablo', 'Marta', 'Andres', 'Carmen', 'Fernando'];
  const ownerLastNames = ['Garcia', 'Rodriguez', 'Martinez', 'Lopez', 'Fernandez', 'Gonzalez', 'Sanchez', 'Perez', 'Torres', 'Ruiz', 'Diaz', 'Moreno', 'Alvarez', 'Jimenez', 'Serrano'];

  return clubNames.map((name, i) => {
    const created = new Date();
    created.setDate(created.getDate() - Math.floor(Math.random() * 300));
    return {
      id: `club-${i + 1}`,
      name,
      city: cities[i],
      country: 'Spain',
      is_active: i < 12,
      owner_user_id: `owner-${i + 1}`,
      owner_name: `${ownerFirstNames[i]} ${ownerLastNames[i]}`,
      owner_email: `${ownerFirstNames[i].toLowerCase()}@${cities[i].toLowerCase().replace(/\s/g, '')}.com`,
      courts_count: Math.floor(Math.random() * 8) + 2,
      bookings_count: Math.floor(Math.random() * 500) + 20,
      created_at: created.toISOString(),
      updated_at: created.toISOString(),
    };
  });
}

const ALL_DUMMY_CLUBS = generateDummyClubs();
// ---- END DUMMY DATA ----

const PAGE_SIZE = 50;

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${active ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}

export default function AdminClubsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  // React Query
  const { data: queryResult, isLoading } = useAdminClubs({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch,
  });
  const updateClubMutation = useAdminUpdateClub();

  // Edit modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editClub, setEditClub] = useState<AdminClub | null>(null);
  const [editForm, setEditForm] = useState({ name: '', is_active: true, owner_user_id: '' });

  // Toggling active - local optimistic overrides
  const [toggleOverrides, setToggleOverrides] = useState<Record<string, boolean>>({});

  // Compute displayed data
  const { clubs, total } = useMemo(() => {
    if (USE_DUMMY_DATA) {
      let filtered = ALL_DUMMY_CLUBS;
      if (debouncedSearch) {
        const q = debouncedSearch.toLowerCase();
        filtered = filtered.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.city.toLowerCase().includes(q) ||
            c.owner_name.toLowerCase().includes(q)
        );
      }
      const start = (page - 1) * PAGE_SIZE;
      return { clubs: filtered.slice(start, start + PAGE_SIZE), total: filtered.length };
    }
    return {
      clubs: queryResult?.data ?? [],
      total: queryResult?.total ?? 0,
    };
  }, [queryResult, debouncedSearch, page]);

  // Apply optimistic toggle overrides
  const displayedClubs = useMemo(
    () =>
      clubs.map((c) =>
        toggleOverrides[c.id] !== undefined ? { ...c, is_active: toggleOverrides[c.id] } : c
      ),
    [clubs, toggleOverrides]
  );

  const loading = USE_DUMMY_DATA ? false : isLoading;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const openEdit = (club: AdminClub) => {
    setEditClub(club);
    setEditForm({
      name: club.name,
      is_active: club.is_active,
      owner_user_id: club.owner_user_id,
    });
    setEditModalOpen(true);
  };

  const handleSave = async () => {
    if (!editClub) return;
    try {
      if (USE_DUMMY_DATA) {
        await new Promise((r) => setTimeout(r, 300));
      } else {
        await updateClubMutation.mutateAsync({
          clubId: editClub.id,
          updates: {
            name: editForm.name,
            is_active: editForm.is_active,
            owner_user_id: editForm.owner_user_id,
          },
        });
      }
      toast.success('Club updated successfully');
      setEditModalOpen(false);
    } catch {
      toast.error('Failed to update club');
    }
  };

  const handleToggleActive = async (club: AdminClub) => {
    const wasActive = club.is_active;
    const newActive = !wasActive;

    // Optimistic update via local override
    setToggleOverrides((prev) => ({ ...prev, [club.id]: newActive }));

    const revert = () => {
      setToggleOverrides((prev) => {
        const next = { ...prev };
        delete next[club.id];
        return next;
      });
    };

    toast.undo(`Club ${wasActive ? 'deactivated' : 'activated'}`, revert);

    try {
      if (!USE_DUMMY_DATA) {
        await updateClubMutation.mutateAsync({
          clubId: club.id,
          updates: { is_active: newActive },
        });
      }
      // Clear override after successful save (query will refetch with correct data)
      setToggleOverrides((prev) => {
        const next = { ...prev };
        delete next[club.id];
        return next;
      });
    } catch {
      revert();
      toast.error('Failed to update club status');
    }
  };

  return (
    <div className="h-full overflow-auto">
      <header className="h-16 bg-white border-b border-border px-6 flex items-center">
        <h1 className="text-xl font-semibold text-text">Clubs</h1>
      </header>

      <div className="p-6 max-w-7xl">
        {/* Filters */}
        <div className="flex items-center gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
            <input
              type="text"
              placeholder="Search by name, city, or owner..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full pl-10 pr-4 py-2 bg-background-secondary border border-border rounded-md text-text placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>
          <span className="text-sm text-text-secondary">{total} clubs</span>
        </div>

        {/* Table */}
        <Card className="overflow-hidden p-0">
          {loading ? (
            <div className="text-center py-12 text-text-secondary">Loading clubs...</div>
          ) : displayedClubs.length === 0 ? (
            <div className="text-center py-12">
              <Building2 className="w-10 h-10 text-text-tertiary mx-auto mb-3" />
              <p className="text-text-secondary font-medium">No clubs found</p>
              <p className="text-sm text-text-tertiary mt-1">Try adjusting your search</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-background-secondary">
                    <th className="text-left py-3 px-4 text-sm font-medium text-text-secondary">Name</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-text-secondary">City / Country</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-text-secondary">Status</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-text-secondary">Owner</th>
                    <th className="text-center py-3 px-4 text-sm font-medium text-text-secondary">Courts</th>
                    <th className="text-center py-3 px-4 text-sm font-medium text-text-secondary">Bookings</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedClubs.map((club) => (
                    <tr key={club.id} className="border-b border-border last:border-0 hover:bg-background-secondary/50">
                      <td className="py-3 px-4">
                        <span className="text-sm font-medium text-text">{club.name}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-sm text-text-secondary">{club.city}, {club.country}</span>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge active={club.is_active} />
                      </td>
                      <td className="py-3 px-4">
                        <div>
                          <span className="text-sm text-text">{club.owner_name}</span>
                          <br />
                          <span className="text-xs text-text-tertiary">{club.owner_email}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="text-sm text-text">{club.courts_count}</span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="text-sm text-text">{club.bookings_count}</span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <Tooltip content="Edit">
                            <Button variant="ghost" size="sm" onClick={() => openEdit(club)}>
                              <Edit2 className="w-4 h-4" />
                            </Button>
                          </Tooltip>
                          <Tooltip content={club.is_active ? 'Deactivate' : 'Activate'}>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleActive(club)}
                              className={club.is_active ? 'text-amber-600 hover:bg-amber-100' : 'text-green-600 hover:bg-green-100'}
                            >
                              <Power className="w-4 h-4" />
                            </Button>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-text-secondary">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page === totalPages}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      <Modal isOpen={editModalOpen} onClose={() => setEditModalOpen(false)} title="Edit Club">
        <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="space-y-4">
          <Input
            label="Club Name"
            value={editForm.name}
            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
          />
          <Input
            label="Owner User ID"
            value={editForm.owner_user_id}
            onChange={(e) => setEditForm({ ...editForm, owner_user_id: e.target.value })}
            placeholder="User ID of the club owner"
          />
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-text">Active Status</label>
            <button
              type="button"
              onClick={() => setEditForm({ ...editForm, is_active: !editForm.is_active })}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                editForm.is_active ? 'bg-primary' : 'bg-gray-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  editForm.is_active ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            <span className="text-sm text-text-secondary">{editForm.is_active ? 'Active' : 'Inactive'}</span>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEditModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={updateClubMutation.isPending}>Save Changes</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
