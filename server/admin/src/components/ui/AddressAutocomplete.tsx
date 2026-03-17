import { useState, useRef, useEffect, useCallback } from 'react';
import { MapPin, Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useDebounce } from '../../hooks/useDebounce';
import { getSessionToken, getAutocomplete, getPlaceDetails } from '../../api/places';
import type { PlacePrediction, PlaceDetails } from '../../types';

interface AddressAutocompleteProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  onPlaceSelect: (details: PlaceDetails) => void;
  placeholder?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
}

export default function AddressAutocomplete({
  label,
  value,
  onChange,
  onPlaceSelect,
  placeholder = 'Start typing an address...',
  error,
  required,
  disabled,
}: AddressAutocompleteProps) {
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const sessionTokenRef = useRef<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const skipNextFetchRef = useRef(false);
  const userIsTypingRef = useRef(false);

  const debouncedValue = useDebounce(value, 300);

  const ensureSessionToken = useCallback(async (): Promise<string> => {
    if (sessionTokenRef.current) return sessionTokenRef.current;
    try {
      const token = await getSessionToken();
      sessionTokenRef.current = token;
      return token;
    } catch {
      const fallback = crypto.randomUUID();
      sessionTokenRef.current = fallback;
      return fallback;
    }
  }, []);

  // Fetch predictions when debounced value changes
  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }

    // Only fetch when user is actively typing, not on initial load with saved value
    if (!userIsTypingRef.current) return;

    if (!debouncedValue || debouncedValue.length < 3) {
      setPredictions([]);
      setIsOpen(false);
      return;
    }

    let cancelled = false;

    const fetchPredictions = async () => {
      setIsLoading(true);
      try {
        const token = await ensureSessionToken();
        const results = await getAutocomplete(debouncedValue, token);
        if (!cancelled) {
          setPredictions(results);
          setIsOpen(results.length > 0);
          setSelectedIndex(-1);
        }
      } catch {
        if (!cancelled) {
          setPredictions([]);
          setIsOpen(false);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchPredictions();
    return () => { cancelled = true; };
  }, [debouncedValue, ensureSessionToken]);

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = async (prediction: PlacePrediction) => {
    setIsOpen(false);
    setPredictions([]);
    setIsLoading(true);

    try {
      const token = sessionTokenRef.current || await ensureSessionToken();
      const details = await getPlaceDetails(prediction.place_id, token);
      skipNextFetchRef.current = true;
      userIsTypingRef.current = false;
      onChange(details.address);
      onPlaceSelect(details);
      // Reset session token for next search
      sessionTokenRef.current = null;
    } catch {
      // Text is already set from onChange above
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || predictions.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex((prev) => (prev < predictions.length - 1 ? prev + 1 : 0));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : predictions.length - 1));
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && selectedIndex < predictions.length) {
          handleSelect(predictions[selectedIndex]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setSelectedIndex(-1);
        break;
    }
  };

  return (
    <div className="w-full" ref={containerRef}>
      {label && (
        <label className="block text-sm font-medium text-text mb-1">
          {label}
          {required && <span className="text-error ml-0.5">*</span>}
        </label>
      )}
      <div className="relative">
        <div className="relative">
          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => {
              userIsTypingRef.current = true;
              onChange(e.target.value);
            }}
            onFocus={() => {
              if (predictions.length > 0) setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled}
            className={cn(
              'w-full pl-9 pr-9 py-2 bg-background-secondary border rounded-md',
              'text-text placeholder:text-text-tertiary',
              'focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent',
              'transition-colors',
              error ? 'border-error focus:ring-error' : 'border-border',
              disabled && 'opacity-50 cursor-not-allowed'
            )}
            role="combobox"
            aria-expanded={isOpen}
            aria-autocomplete="list"
            aria-controls="address-listbox"
            autoComplete="off"
          />
          {isLoading && (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary animate-spin" />
          )}
        </div>

        {isOpen && predictions.length > 0 && (
          <ul
            id="address-listbox"
            role="listbox"
            className="absolute z-50 w-full mt-1 bg-background border border-border rounded-md shadow-lg max-h-64 overflow-y-auto"
          >
            {predictions.map((prediction, index) => (
              <li
                key={prediction.place_id}
                role="option"
                aria-selected={index === selectedIndex}
                onClick={() => handleSelect(prediction)}
                className={cn(
                  'px-4 py-3 cursor-pointer transition-colors',
                  'hover:bg-background-secondary',
                  index === selectedIndex && 'bg-primary/10'
                )}
              >
                <div className="text-sm font-medium text-text">
                  {prediction.structured_formatting.main_text}
                </div>
                <div className="text-xs text-text-secondary mt-0.5">
                  {prediction.structured_formatting.secondary_text}
                </div>
              </li>
            ))}
            <li className="px-4 py-2 text-[10px] text-text-tertiary border-t border-border">
              Powered by Google
            </li>
          </ul>
        )}
      </div>
      {error && <p className="mt-1 text-sm text-error">{error}</p>}
    </div>
  );
}
