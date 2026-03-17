import { useState, useEffect } from 'react';
import { UserPlus, Trash2, Pencil, Import, Download, Search, History } from 'lucide-react';
import Header from '../components/layout/Header';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import CustomSelect from '../components/ui/CustomSelect';
import Modal from '../components/ui/Modal';
import Badge from '../components/ui/Badge';
import Tooltip from '../components/ui/Tooltip';
import PhoneInput from '../components/ui/PhoneInput';
import PlayerHistoryModal from '../components/players/PlayerHistoryModal';
import { useAuthStore } from '../store/auth';
import { toast } from '../store/toast';
import { getCountryByName, countries } from '../utils/countries';
import { usePlayers } from '../hooks/queries';
import { useCreatePlayer, useUpdatePlayer, useDeletePlayer, useImportPlayers } from '../hooks/mutations';
import type { ClubPlayer } from '../types';

const LEVEL_OPTIONS = [
  { value: '', label: 'All Levels' },
  ...Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: `Level ${i + 1}` })),
];

const GENDER_OPTIONS = [
  { value: '', label: 'All Genders' },
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
];

const GENDER_FORM_OPTIONS = [
  { value: '', label: 'Select gender' },
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
];

const LEVEL_FORM_OPTIONS = [
  { value: '', label: 'Select level' },
  ...Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: `Level ${i + 1}` })),
];

// Sorted longest first so "+355" matches before "+3"
const dialCodesSorted = countries.map(c => c.dialCode).sort((a, b) => b.length - a.length);

function formatPhone(phone: string): string {
  if (!phone?.startsWith('+') || phone.includes(' ')) return phone;
  for (const code of dialCodesSorted) {
    if (phone.startsWith(code)) {
      return `${code} ${phone.slice(code.length)}`;
    }
  }
  return phone;
}

export default function PlayersPage() {
  const { club } = useAuthStore();
  const createPlayerMutation = useCreatePlayer(club?.id);
  const updatePlayerMutation = useUpdatePlayer(club?.id);
  const deletePlayerMutation = useDeletePlayer(club?.id);
  const importPlayersMutation = useImportPlayers(club?.id);

  const [page, setPage] = useState(1);

  // Filters
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [levelFilter, genderFilter]);

  const { data: playersData, isLoading: loading } = usePlayers(club?.id, {
    search: debouncedSearch || undefined,
    level: levelFilter ? Number(levelFilter) : undefined,
    gender: genderFilter || undefined,
    page,
    limit: 20,
  });

  const players = playersData?.players ?? [];
  const totalPlayers = playersData?.total ?? 0;
  const totalPages = playersData?.total_pages ?? 1;

  // Add/Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<ClubPlayer | null>(null);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formLevel, setFormLevel] = useState('');
  const [formGender, setFormGender] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Delete modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [playerToDelete, setPlayerToDelete] = useState<ClubPlayer | null>(null);

  // Import modal state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importData, setImportData] = useState<Array<{ name: string; phone: string; level?: number; gender?: string }>>([]);
  const [importError, setImportError] = useState('');

  // History modal state
  const [historyPlayer, setHistoryPlayer] = useState<ClubPlayer | null>(null);

  const openAddModal = () => {
    setEditingPlayer(null);
    setFormName('');
    setFormPhone('');
    setFormLevel('');
    setFormGender('');
    setFormEmail('');
    setFormNotes('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (player: ClubPlayer) => {
    setEditingPlayer(player);
    setFormName(player.name);
    setFormPhone(player.phone);
    setFormLevel(player.level ? String(player.level) : '');
    setFormGender(player.gender || '');
    setFormEmail(player.email || '');
    setFormNotes(player.notes || '');
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!club) return;

    if (!formName.trim() || !formPhone.trim()) {
      setFormError('Name and phone are required');
      return;
    }

    setFormError('');

    try {
      if (editingPlayer) {
        await updatePlayerMutation.mutateAsync({
          playerId: editingPlayer.id,
          data: {
            name: formName.trim(),
            phone: formPhone.trim(),
            level: formLevel ? Number(formLevel) : null,
            gender: formGender || null,
            email: formEmail.trim() || null,
            notes: formNotes.trim() || null,
          },
        });
        toast.success('Player updated');
      } else {
        await createPlayerMutation.mutateAsync({
          name: formName.trim(),
          phone: formPhone.trim(),
          level: formLevel ? Number(formLevel) : undefined,
          gender: formGender || undefined,
          email: formEmail.trim() || undefined,
          notes: formNotes.trim() || undefined,
        });
        toast.success('Player added');
      }
      setModalOpen(false);
    } catch (err: any) {
      const message = err.response?.data?.error?.message || 'Failed to save player';
      setFormError(message);
    }
  };

  const handleDelete = async () => {
    if (!club || !playerToDelete) return;

    try {
      await deletePlayerMutation.mutateAsync(playerToDelete.id);
      toast.success('Player deleted');
      setDeleteModalOpen(false);
      setPlayerToDelete(null);
    } catch {
      toast.error('Failed to delete player');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportError('');

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split('\n').filter(line => line.trim());

      if (lines.length < 2) {
        setImportError('CSV must have a header row and at least one data row');
        return;
      }

      const rows = lines.slice(1).map(line => {
        const cols = line.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
        return {
          name: cols[0] || '',
          phone: cols[1] || '',
          level: cols[2] ? Number(cols[2]) : undefined,
          gender: cols[3] || undefined,
        };
      }).filter(r => r.name && r.phone);

      if (rows.length === 0) {
        setImportError('No valid rows found in CSV');
        return;
      }

      if (rows.length > 500) {
        setImportError('Maximum 500 players per import');
        return;
      }

      setImportData(rows);
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!club || importData.length === 0) return;

    setImportError('');

    try {
      const result = await importPlayersMutation.mutateAsync(importData);
      const messages = [];
      if (result.imported > 0) messages.push(`${result.imported} imported`);
      if (result.skipped > 0) messages.push(`${result.skipped} updated`);
      if (result.errors.length > 0) messages.push(`${result.errors.length} errors`);
      toast.success(`Import complete: ${messages.join(', ')}`);
      setImportModalOpen(false);
      setImportData([]);
    } catch {
      toast.error('Import failed');
    }
  };

  const downloadTemplate = () => {
    const csv = 'name,phone,level,gender\nJohn Doe,+34612345678,5,MALE\nJane Doe,+34698765432,3,FEMALE\n';
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'players_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const getLevelBadge = (level: number | null) => {
    if (!level) return <span className="text-text-tertiary">-</span>;
    return <Badge variant="primary">{level}</Badge>;
  };

  const getGenderBadge = (gender: string | null) => {
    if (!gender) return <span className="text-text-tertiary">-</span>;
    return (
      <Badge variant={gender === 'MALE' ? 'primary' : 'warning'}>
        {gender === 'MALE' ? 'M' : 'F'}
      </Badge>
    );
  };

  return (
    <div className="h-full overflow-auto">
      <Header title="Players" />

      <div className="p-3 sm:p-6">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <p className="text-text-secondary">
            Manage your club's player database ({totalPlayers} players)
          </p>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <Button
              variant="outline"
              onClick={() => {
                setImportData([]);
                setImportError('');
                setImportModalOpen(true);
              }}
            >
              <Import className="w-4 h-4 mr-2" />
              Import CSV
            </Button>
            <Button onClick={openAddModal}>
              <UserPlus className="w-4 h-4 mr-2" />
              Add Player
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 mb-4">
          <div className="flex-1 max-w-sm relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
            <input
              type="text"
              placeholder="Search by name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-background-secondary border border-border rounded-md text-text focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-full sm:w-36">
              <CustomSelect
                options={LEVEL_OPTIONS}
                value={levelFilter}
                onChange={setLevelFilter}
              />
            </div>
            <div className="w-full sm:w-36">
              <CustomSelect
                options={GENDER_OPTIONS}
                value={genderFilter}
                onChange={setGenderFilter}
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <Card className="overflow-hidden">
          {loading ? (
            <div className="py-12 text-center text-text-secondary">Loading...</div>
          ) : players.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-text-secondary mb-2">
                {debouncedSearch || levelFilter || genderFilter
                  ? 'No players match your filters'
                  : 'No players yet'}
              </p>
              {!debouncedSearch && !levelFilter && !genderFilter && (
                <p className="text-text-tertiary text-sm">
                  Add players manually or import from a CSV file
                </p>
              )}
            </div>
          ) : (
            <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px]">
                <thead>
                  <tr className="border-b border-border bg-background-secondary">
                    <th className="text-left px-4 py-3 text-sm font-medium text-text-secondary">Name</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-text-secondary">Phone</th>
                    <th className="text-center px-4 py-3 text-sm font-medium text-text-secondary">Level</th>
                    <th className="text-center px-4 py-3 text-sm font-medium text-text-secondary">Gender</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-text-secondary">Email</th>
                    <th className="text-right px-4 py-3 text-sm font-medium text-text-secondary">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((player) => (
                    <tr key={player.id} className="border-b border-border last:border-0 hover:bg-background-secondary/50">
                      <td className="px-4 py-3">
                        <span className="font-medium text-text">{player.name}</span>
                      </td>
                      <td className="px-4 py-3 text-text-secondary">{formatPhone(player.phone)}</td>
                      <td className="px-4 py-3 text-center">{getLevelBadge(player.level)}</td>
                      <td className="px-4 py-3 text-center">{getGenderBadge(player.gender)}</td>
                      <td className="px-4 py-3 text-text-secondary">{player.email || '-'}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Tooltip content="History">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setHistoryPlayer(player)}
                            >
                              <History className="w-4 h-4" />
                            </Button>
                          </Tooltip>
                          <Tooltip content="Edit">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditModal(player)}
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                          </Tooltip>
                          <Tooltip content="Delete">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setPlayerToDelete(player);
                                setDeleteModalOpen(true);
                              }}
                              className="text-error hover:bg-error/10"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

            </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-border">
                  <span className="text-sm text-text-secondary">
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      disabled={page <= 1}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      disabled={page >= totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      </div>

      {/* Add/Edit Player Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPlayer ? 'Edit Player' : 'Add Player'}
      >
        <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="space-y-4">
          <Input
            label="Name *"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            placeholder="Player name"
          />
          <PhoneInput
            label="Phone"
            value={formPhone}
            onChange={setFormPhone}
            defaultCountryCode={getCountryByName(club?.country || '')?.code || 'ES'}
            required
          />
          <div className="grid grid-cols-2 gap-4">
            <CustomSelect
              label="Level"
              options={LEVEL_FORM_OPTIONS}
              value={formLevel}
              onChange={setFormLevel}
            />
            <CustomSelect
              label="Gender"
              options={GENDER_FORM_OPTIONS}
              value={formGender}
              onChange={setFormGender}
            />
          </div>
          <Input
            label="Email"
            type="email"
            value={formEmail}
            onChange={(e) => setFormEmail(e.target.value)}
            placeholder="player@example.com"
          />
          <Input
            label="Notes"
            value={formNotes}
            onChange={(e) => setFormNotes(e.target.value)}
            placeholder="Any notes..."
          />

          {formError && (
            <p className="text-sm text-error">{formError}</p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              loading={createPlayerMutation.isPending || updatePlayerMutation.isPending}
              disabled={!formName.trim() || !formPhone.trim()}
            >
              {editingPlayer ? 'Save Changes' : 'Add Player'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setPlayerToDelete(null);
        }}
        title="Delete Player"
      >
        <div className="space-y-4">
          <p className="text-text-secondary">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-text">{playerToDelete?.name}</span>?
            Their existing bookings will not be affected.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => {
                setDeleteModalOpen(false);
                setPlayerToDelete(null);
              }}
            >
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deletePlayerMutation.isPending}>
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
          </div>
        </div>
      </Modal>

      {/* Player History Modal */}
      {historyPlayer && club && (
        <PlayerHistoryModal
          isOpen={!!historyPlayer}
          onClose={() => setHistoryPlayer(null)}
          player={historyPlayer}
          clubId={club.id}
        />
      )}

      {/* CSV Import Modal */}
      <Modal
        isOpen={importModalOpen}
        onClose={() => {
          setImportModalOpen(false);
          setImportData([]);
          setImportError('');
        }}
        title="Import Players from CSV"
      >
        <div className="space-y-4">
          <p className="text-text-secondary text-sm">
            Upload a CSV file with columns: name, phone, level (1-10), gender (MALE/FEMALE).
            Players with existing phone numbers will be updated.
          </p>

          <button
            onClick={downloadTemplate}
            className="flex items-center gap-2 text-sm text-primary hover:underline"
          >
            <Download className="w-4 h-4" />
            Download template
          </button>

          <input
            type="file"
            accept=".csv"
            onChange={handleFileUpload}
            className="block w-full text-sm text-text-secondary file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-primary/10 file:text-primary hover:file:bg-primary/20 file:cursor-pointer"
          />

          {importError && (
            <p className="text-sm text-error">{importError}</p>
          )}

          {importData.length > 0 && (
            <div>
              <p className="text-sm font-medium text-text mb-2">
                Preview ({importData.length} players)
              </p>
              <div className="max-h-40 overflow-y-auto border border-border rounded-md">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-background-secondary">
                      <th className="text-left px-3 py-1.5">Name</th>
                      <th className="text-left px-3 py-1.5">Phone</th>
                      <th className="text-center px-3 py-1.5">Level</th>
                      <th className="text-center px-3 py-1.5">Gender</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importData.slice(0, 5).map((row, i) => (
                      <tr key={i} className="border-b border-border last:border-0">
                        <td className="px-3 py-1.5">{row.name}</td>
                        <td className="px-3 py-1.5">{row.phone}</td>
                        <td className="px-3 py-1.5 text-center">{row.level || '-'}</td>
                        <td className="px-3 py-1.5 text-center">{row.gender || '-'}</td>
                      </tr>
                    ))}
                    {importData.length > 5 && (
                      <tr>
                        <td colSpan={4} className="px-3 py-1.5 text-center text-text-tertiary">
                          ...and {importData.length - 5} more
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => {
                setImportModalOpen(false);
                setImportData([]);
                setImportError('');
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleImport}
              loading={importPlayersMutation.isPending}
              disabled={importData.length === 0}
            >
              <Import className="w-4 h-4 mr-2" />
              Import {importData.length > 0 ? `(${importData.length})` : ''}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
