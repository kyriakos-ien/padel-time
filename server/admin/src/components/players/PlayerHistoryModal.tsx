import { useState } from 'react';
import { Calendar, Users, MapPin, Clock } from 'lucide-react';
import Modal from '../ui/Modal';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { usePlayerHistory } from '../../hooks/queries';
import type { ClubPlayer } from '../../types';

interface PlayerHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: ClubPlayer;
  clubId: string;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function formatHour(hour: number): string {
  return `${hour.toString().padStart(2, '0')}:00`;
}

function statusBadge(status: string) {
  const variant = status === 'CONFIRMED' ? 'success'
    : status === 'CANCELLED' ? 'error'
    : status === 'PENDING_PAYMENT' ? 'warning'
    : 'default';
  return <Badge variant={variant}>{status.replace('_', ' ')}</Badge>;
}

function typeBadge(type: string) {
  const variant = type === 'PUBLIC_EVENT' ? 'warning'
    : type === 'COACHING' ? 'default'
    : 'primary';
  const label = type === 'PUBLIC_EVENT' ? 'Open Match'
    : type === 'COACHING' ? 'Coaching'
    : 'Match';
  return <Badge variant={variant}>{label}</Badge>;
}

export default function PlayerHistoryModal({ isOpen, onClose, player, clubId }: PlayerHistoryModalProps) {
  const [page, setPage] = useState(1);
  const { data, isLoading } = usePlayerHistory(clubId, player.id, page);

  const bookings = data?.bookings ?? [];
  const stats = data?.stats;
  const totalPages = data?.total_pages ?? 1;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`${player.name} — History`} size="lg">
      {/* Stats Summary */}
      {stats && stats.total_games > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="bg-background-secondary rounded-lg p-3 text-center">
            <Calendar className="w-4 h-4 mx-auto mb-1 text-primary" />
            <div className="text-lg font-semibold text-text">{stats.total_games}</div>
            <div className="text-xs text-text-tertiary">Total Games</div>
          </div>
          <div className="bg-background-secondary rounded-lg p-3 text-center">
            <Users className="w-4 h-4 mx-auto mb-1 text-primary" />
            <div className="text-sm font-semibold text-text truncate">
              {stats.most_frequent_co_player?.name ?? '-'}
            </div>
            <div className="text-xs text-text-tertiary">
              {stats.most_frequent_co_player ? `${stats.most_frequent_co_player.count} games` : 'Top Partner'}
            </div>
          </div>
          <div className="bg-background-secondary rounded-lg p-3 text-center">
            <MapPin className="w-4 h-4 mx-auto mb-1 text-primary" />
            <div className="text-sm font-semibold text-text truncate">
              {stats.preferred_court?.name ?? '-'}
            </div>
            <div className="text-xs text-text-tertiary">
              {stats.preferred_court ? `${stats.preferred_court.count} times` : 'Fav Court'}
            </div>
          </div>
          <div className="bg-background-secondary rounded-lg p-3 text-center">
            <Clock className="w-4 h-4 mx-auto mb-1 text-primary" />
            <div className="text-lg font-semibold text-text">
              {stats.preferred_hour !== null ? formatHour(stats.preferred_hour) : '-'}
            </div>
            <div className="text-xs text-text-tertiary">Fav Time</div>
          </div>
        </div>
      )}

      {/* Bookings List */}
      {isLoading ? (
        <div className="py-8 text-center text-text-secondary">Loading history...</div>
      ) : bookings.length === 0 ? (
        <div className="py-8 text-center text-text-secondary">No booking history yet</div>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div key={b.id} className="border border-border rounded-lg p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium text-text">{formatDate(b.start_at)}</span>
                  <span className="text-text-secondary">
                    {formatTime(b.start_at)} – {formatTime(b.end_at)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {typeBadge(b.type)}
                  {statusBadge(b.status)}
                </div>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-text-secondary">{b.court_name}</span>
                {b.co_players.length > 0 && (
                  <span className="text-text-tertiary text-xs">
                    with {b.co_players.map(p => p.name).join(', ')}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 mt-4 border-t border-border">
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
    </Modal>
  );
}
