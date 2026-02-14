import { useState, useEffect } from 'react';
import { Search, UserPlus, X } from 'lucide-react';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { toast } from '../../store/toast';
import { getPlayers, addPlayerToEvent } from '../../api/players';
import type { ClubPlayer, EventDetails } from '../../types';

interface PlayerPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  clubId: string;
  eventId: string;
  event: EventDetails;
  onPlayerAdded: () => void;
}

export default function PlayerPickerModal({
  isOpen,
  onClose,
  clubId,
  eventId,
  event,
  onPlayerAdded,
}: PlayerPickerModalProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [players, setPlayers] = useState<ClubPlayer[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);

  // Reset search when modal opens
  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setDebouncedSearch('');
    }
  }, [isOpen]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Load players when open and search changes (with cancellation to prevent stale results)
  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setLoading(true);

    getPlayers(clubId, {
      search: debouncedSearch || undefined,
      limit: 50,
    })
      .then((result) => {
        if (!cancelled) setPlayers(result.players);
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load players');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [isOpen, clubId, debouncedSearch]);

  const isCompatible = (player: ClubPlayer): { ok: boolean; reason?: string } => {
    if (!player.level || !player.gender) {
      return { ok: false, reason: 'Missing level or gender' };
    }

    // Check skill compatibility
    if (Math.abs(player.level - event.required_level) > 2) {
      return { ok: false, reason: `Level ${player.level} too far from ${event.required_level}` };
    }

    // Check gender compatibility
    if (event.gender_rule === 'MIXED') {
      if (player.gender === 'MALE' && event.male_count >= 2) {
        return { ok: false, reason: 'Max 2 males reached' };
      }
      if (player.gender === 'FEMALE' && event.female_count >= 2) {
        return { ok: false, reason: 'Max 2 females reached' };
      }
    } else if (event.gender_rule === 'SAME_GENDER' && event.slots_filled > 0) {
      const existingGender = event.male_count > 0 ? 'MALE' : 'FEMALE';
      if (player.gender !== existingGender) {
        return { ok: false, reason: `${existingGender} only` };
      }
    }

    // Check if already a participant
    const alreadyIn = event.participants.some(p => p.guest_id === player.id);
    if (alreadyIn) {
      return { ok: false, reason: 'Already in event' };
    }

    return { ok: true };
  };

  const handleAddPlayer = async (player: ClubPlayer) => {
    setAdding(player.id);
    try {
      await addPlayerToEvent(clubId, eventId, player.id);
      toast.success(`${player.name} added to event`);
      onPlayerAdded();
      onClose();
    } catch (err: any) {
      const message = err.response?.data?.error?.message || 'Failed to add player';
      toast.error(message);
    } finally {
      setAdding(null);
    }
  };

  if (!isOpen) return null;

  const spotsLeft = event.slots_total - event.slots_filled;

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />

      {/* Modal */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg bg-white rounded-lg shadow-xl z-50 max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-lg font-semibold text-text">Add Player to Event</h2>
          <button
            onClick={onClose}
            className="p-1 text-text-secondary hover:text-text rounded-md hover:bg-background-secondary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Event Info */}
        <div className="px-6 py-3 bg-background-secondary border-b border-border flex items-center gap-3 flex-wrap">
          <Badge variant="primary">Level {event.required_level}</Badge>
          <Badge variant={event.gender_rule === 'MIXED' ? 'warning' : 'default'}>
            {event.gender_rule}
          </Badge>
          <Badge variant={spotsLeft > 0 ? 'success' : 'error'}>
            {event.slots_filled}/{event.slots_total} Players
          </Badge>
          {event.gender_rule === 'MIXED' && (
            <span className="text-xs text-text-tertiary">
              ({event.male_count}M / {event.female_count}F)
            </span>
          )}
        </div>

        {/* Search */}
        <div className="px-6 py-3 border-b border-border">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
            <input
              type="text"
              placeholder="Search players..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
              className="w-full pl-10 pr-4 py-2 bg-background-secondary border border-border rounded-md text-text focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>
        </div>

        {/* Player List */}
        <div className="flex-1 overflow-y-auto px-6 py-2">
          {loading ? (
            <div className="py-8 text-center text-text-secondary">Loading...</div>
          ) : players.length === 0 ? (
            <div className="py-8 text-center text-text-secondary">
              {debouncedSearch ? 'No players match your search' : 'No players in your database'}
            </div>
          ) : (
            <div className="space-y-1">
              {players.map((player) => {
                const compat = isCompatible(player);
                return (
                  <div
                    key={player.id}
                    className={`flex items-center justify-between p-3 rounded-lg ${
                      compat.ok ? 'hover:bg-background-secondary' : 'opacity-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-primary/10 rounded-full flex items-center justify-center">
                        <span className="text-primary font-semibold text-sm">
                          {player.name[0]?.toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium text-text text-sm">{player.name}</p>
                        <div className="flex items-center gap-2">
                          {player.level && (
                            <span className="text-xs text-text-tertiary">Lvl {player.level}</span>
                          )}
                          {player.gender && (
                            <span className="text-xs text-text-tertiary">
                              {player.gender === 'MALE' ? 'M' : 'F'}
                            </span>
                          )}
                          {!compat.ok && (
                            <span className="text-xs text-error">{compat.reason}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    {compat.ok && (
                      <Button
                        size="sm"
                        onClick={() => handleAddPlayer(player)}
                        loading={adding === player.id}
                        disabled={adding !== null}
                      >
                        <UserPlus className="w-4 h-4 mr-1" />
                        Add
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
