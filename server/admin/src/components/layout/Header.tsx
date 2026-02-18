import { useState, useRef, useEffect } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useAuthStore } from '../../store/auth';
import { Building2, ChevronDown, Plus, Check, Mail, Menu } from 'lucide-react';
import type { LayoutContext } from './Layout';

interface HeaderProps {
  title: string;
}

export default function Header({ title }: HeaderProps) {
  const navigate = useNavigate();
  const { club, clubs, switchClub, user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const context = useOutletContext<LayoutContext | undefined>();
  const onMenuClick = context?.onMenuClick;

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSwitchClub = (selectedClub: typeof club) => {
    if (selectedClub && selectedClub.id !== club?.id) {
      switchClub(selectedClub);
    }
    setIsOpen(false);
  };

  const handleAddClub = () => {
    setIsOpen(false);
    navigate('/onboarding');
  };

  return (
    <header className="h-16 bg-white border-b border-border px-4 md:px-6 flex items-center justify-between">
      <div className="flex items-center gap-3">
        {onMenuClick && (
          <button
            onClick={onMenuClick}
            className="md:hidden p-2 -ml-2 rounded-lg hover:bg-background-secondary transition-colors"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5 text-text-secondary" />
          </button>
        )}
        <h1 className="text-xl font-semibold text-text">{title}</h1>
      </div>

      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Switch club"
          className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 rounded-lg hover:bg-background-secondary transition-colors"
        >
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
            <Building2 className="w-5 h-5 text-primary" />
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-sm font-medium text-text">{club?.name || 'Select Club'}</p>
            <p className="text-xs text-text-secondary">{club?.city}</p>
          </div>
          <ChevronDown className={`w-4 h-4 text-text-secondary transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>

        {isOpen && (
          <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-lg shadow-lg border border-border py-2 z-50">
            {/* Current and other clubs */}
            <div className="px-3 py-1.5">
              <p className="text-xs font-medium text-text-tertiary uppercase tracking-wide">Your Clubs</p>
            </div>

            {clubs.map((c) => (
              <button
                key={c.id}
                onClick={() => handleSwitchClub(c)}
                className="w-full px-3 py-2 flex items-center gap-3 hover:bg-background-secondary transition-colors"
              >
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-4 h-4 text-primary" />
                </div>
                <div className="text-left flex-1 min-w-0">
                  <p className="text-sm font-medium text-text truncate">{c.name}</p>
                  <p className="text-xs text-text-secondary truncate">{c.city}, {c.country}</p>
                  {isAdmin && c.owner_email && (
                    <p className="text-xs text-text-tertiary truncate flex items-center gap-1 mt-0.5">
                      <Mail className="w-3 h-3" />
                      {c.owner_email}
                    </p>
                  )}
                </div>
                {c.id === club?.id && (
                  <Check className="w-4 h-4 text-primary flex-shrink-0" />
                )}
              </button>
            ))}

            {/* Divider */}
            <div className="my-2 border-t border-border" />

            {/* Add new club */}
            <button
              onClick={handleAddClub}
              className="w-full px-3 py-2 flex items-center gap-3 hover:bg-background-secondary transition-colors text-primary"
            >
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Plus className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium">Add New Club</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
