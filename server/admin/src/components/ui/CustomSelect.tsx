import { useState, useEffect, useRef, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../utils/cn';

interface CustomSelectProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string; disabled?: boolean }[];
  disabled?: boolean;
  placeholder?: string;
  icon?: ReactNode;
  badgeForDisabled?: (option: { value: string; label: string }) => string | null;
}

export default function CustomSelect({
  label,
  value,
  onChange,
  options,
  disabled,
  placeholder,
  icon,
  badgeForDisabled,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Scroll to selected option when opening (only the list, not parent containers)
  useEffect(() => {
    if (isOpen && listRef.current) {
      const selected = listRef.current.querySelector('[data-selected="true"]') as HTMLElement | null;
      if (selected) {
        listRef.current.scrollTop = selected.offsetTop - listRef.current.offsetHeight / 2 + selected.offsetHeight / 2;
      }
    }
  }, [isOpen]);

  const selectedOption = options.find(o => o.value === value);
  const hasAvailable = options.some(o => !o.disabled);

  return (
    <div className="w-full" ref={containerRef}>
      {label && <label className="block text-sm font-medium text-text mb-1">{label}</label>}
      <div className="relative">
        <button
          type="button"
          onClick={() => !disabled && setIsOpen(!isOpen)}
          disabled={disabled}
          className={cn(
            'w-full px-4 py-2 bg-background-secondary border border-border rounded-md',
            'text-left text-text flex items-center justify-between',
            'focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent',
            'transition-colors',
            disabled && 'opacity-60 cursor-not-allowed bg-background-tertiary',
            !disabled && 'cursor-pointer'
          )}
        >
          <span className="flex items-center gap-2">
            {icon}
            {disabled && !hasAvailable ? placeholder : selectedOption?.label || value}
          </span>
          <ChevronDown className={cn('w-4 h-4 text-text-secondary transition-transform', isOpen && 'rotate-180')} />
        </button>

        {isOpen && (
          <div
            ref={listRef}
            className="absolute z-50 w-full mt-1 bg-background border border-border rounded-md shadow-lg max-h-48 overflow-y-auto"
          >
            {options.map((option) => {
              const badge = option.disabled && badgeForDisabled ? badgeForDisabled(option) : null;
              return (
                <button
                  key={option.value}
                  type="button"
                  data-selected={option.value === value}
                  onClick={() => {
                    if (!option.disabled) {
                      onChange(option.value);
                      setIsOpen(false);
                    }
                  }}
                  className={cn(
                    'w-full px-4 py-2 text-left text-sm transition-colors',
                    option.value === value && !option.disabled && 'bg-primary/10 text-primary font-medium',
                    option.disabled
                      ? 'text-text-tertiary bg-background-secondary/50 cursor-not-allowed'
                      : 'text-text hover:bg-background-secondary cursor-pointer'
                  )}
                  disabled={option.disabled}
                >
                  <span className="flex items-center justify-between">
                    <span>{option.label}</span>
                    {badge && (
                      <span className="text-xs text-text-tertiary">{badge}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
