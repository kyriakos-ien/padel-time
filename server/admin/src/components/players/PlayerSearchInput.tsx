import { useState, useRef, useEffect, useMemo } from 'react';
import { Search, Loader2, UserPlus } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useDebounce } from '../../hooks/useDebounce';
import { searchGuests, type GuestSearchResult } from '../../api/players';
import { countries } from '../../utils/countries';

interface PlayerResult {
  id: string;
  name: string;
  phone: string;
}

interface PlayerSearchInputProps {
  clubId: string;
  onSelect: (player: PlayerResult) => void;
  placeholder?: string;
  disabled?: boolean;
  excludeIds?: string[];
  defaultCountryCode?: string;
}

export default function PlayerSearchInput({
  clubId,
  onSelect,
  placeholder = 'Search by name or phone...',
  disabled,
  excludeIds,
  defaultCountryCode = 'ES',
}: PlayerSearchInputProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GuestSearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const defaultDialCode = countries.find(c => c.code === defaultCountryCode)?.dialCode || '+34';
  const [dialCode, setDialCode] = useState(defaultDialCode);
  const [newPhone, setNewPhone] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const debouncedQuery = useDebounce(query, 300);

  const filteredResults = useMemo(() => {
    if (!excludeIds || excludeIds.length === 0) return results;
    return results.filter(g => !excludeIds.includes(g.id));
  }, [results, excludeIds]);

  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.length < 2) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    let cancelled = false;

    const search = async () => {
      setIsLoading(true);
      try {
        const guests = await searchGuests(clubId, debouncedQuery);
        if (!cancelled) {
          setResults(guests);
          setIsOpen(true);
          setSelectedIndex(-1);
        }
      } catch {
        if (!cancelled) {
          setResults([]);
          setIsOpen(false);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    search();
    return () => { cancelled = true; };
  }, [debouncedQuery, clubId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setShowCreate(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (player: GuestSearchResult) => {
    onSelect({ id: player.id, name: player.name, phone: player.phone });
    setQuery('');
    setResults([]);
    setIsOpen(false);
  };

  const dialCodeMatch = countries.find(c => c.dialCode === dialCode);
  const dialCodeError = dialCode && !dialCodeMatch ? 'Invalid country code' : '';

  const handleCreateNew = () => {
    if (!newName.trim() || !newPhone.trim() || dialCodeError) return;
    const fullPhone = `${dialCode} ${newPhone.trim()}`;
    onSelect({ id: '', name: newName.trim(), phone: fullPhone });
    setQuery('');
    setNewName('');
    setNewPhone('');
    setDialCode(defaultDialCode);
    setShowCreate(false);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || filteredResults.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev => (prev < filteredResults.length - 1 ? prev + 1 : 0));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev => (prev > 0 ? prev - 1 : filteredResults.length - 1));
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && selectedIndex < filteredResults.length) {
          handleSelect(filteredResults[selectedIndex]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setSelectedIndex(-1);
        break;
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onFocus={() => { if (filteredResults.length > 0) setIsOpen(true); }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className={cn(
            'w-full pl-9 pr-9 py-2 bg-background-secondary border border-border rounded-md',
            'text-sm text-text placeholder:text-text-tertiary',
            'focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent',
            disabled && 'opacity-50 cursor-not-allowed'
          )}
          autoComplete="off"
        />
        {isLoading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4">
            <Loader2 className="w-4 h-4 text-text-tertiary animate-spin" />
          </div>
        )}
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-background border border-border rounded-md shadow-lg max-h-64 overflow-y-auto">
          {filteredResults.map((player, index) => (
            <button
              key={player.id}
              type="button"
              onClick={() => handleSelect(player)}
              className={cn(
                'w-full px-3 py-2 text-left hover:bg-background-secondary transition-colors',
                index === selectedIndex && 'bg-primary/10'
              )}
            >
              <div className="text-sm font-medium text-text">{player.name}</div>
              <div className="text-xs text-text-secondary">{player.phone}</div>
            </button>
          ))}

          {filteredResults.length === 0 && !isLoading && debouncedQuery.length >= 2 && (
            <div className="px-3 py-2 text-sm text-text-tertiary">No players found</div>
          )}

          {!showCreate ? (
            <button
              type="button"
              onClick={() => {
                setShowCreate(true);
                setNewName(query);
              }}
              className="w-full px-3 py-2 text-left text-sm text-primary hover:bg-background-secondary border-t border-border flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              Add new player
            </button>
          ) : (
            <div className="p-3 border-t border-border space-y-2">
              <input
                type="text"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                placeholder="Name"
                className="w-full px-3 py-1.5 text-sm bg-background-secondary border border-border rounded-md text-text placeholder:text-text-tertiary focus:outline-none focus:ring-1 focus:ring-primary"
                autoFocus
              />
              <div className="flex gap-1.5">
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-sm">{dialCodeMatch?.flag || '❓'}</span>
                  <input
                    type="text"
                    value={dialCode}
                    onChange={e => {
                      const val = e.target.value;
                      setDialCode(val.startsWith('+') ? val : '+' + val);
                    }}
                    className={cn(
                      'w-14 px-1.5 py-1.5 text-sm text-center bg-background-secondary border rounded-md text-text focus:outline-none focus:ring-1 focus:ring-primary',
                      dialCodeError ? 'border-error' : 'border-border'
                    )}
                  />
                </div>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={e => setNewPhone(e.target.value.replace(/[^\d\s]/g, ''))}
                  placeholder="Phone number"
                  className="flex-1 px-3 py-1.5 text-sm bg-background-secondary border border-border rounded-md text-text placeholder:text-text-tertiary focus:outline-none focus:ring-1 focus:ring-primary min-w-0"
                />
              </div>
              {dialCodeError && (
                <p className="text-xs text-error">{dialCodeError}</p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => { setShowCreate(false); setDialCode(defaultDialCode); setNewPhone(''); }}
                  className="flex-1 px-3 py-1.5 text-xs text-text-secondary border border-border rounded-md hover:bg-background-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateNew}
                  disabled={!newName.trim() || !newPhone.trim() || !!dialCodeError}
                  className="flex-1 px-3 py-1.5 text-xs text-white bg-primary rounded-md hover:bg-primary/90 disabled:opacity-50"
                >
                  Add
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
