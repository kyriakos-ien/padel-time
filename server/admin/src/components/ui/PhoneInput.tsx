import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { cn } from '../../utils/cn';
import { countries, Country } from '../../utils/countries';

interface PhoneInputProps {
  label?: string;
  value: string;
  onChange: (fullPhone: string) => void;
  error?: string;
  required?: boolean;
  placeholder?: string;
  defaultCountryCode?: string;
  compact?: boolean;
  dropUp?: boolean;
}

export default function PhoneInput({
  label,
  value,
  onChange,
  error,
  required,
  placeholder = 'Phone number',
  defaultCountryCode = 'GR',
  compact,
  dropUp,
}: PhoneInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Parse the value to extract dial code and number
  const parsePhone = (phone: string): { country: Country; number: string } => {
    const defaultCountry = countries.find((c) => c.code === defaultCountryCode) || countries[0];

    if (!phone) {
      return { country: defaultCountry, number: '' };
    }

    // Try to find matching dial code
    for (const country of countries.sort((a, b) => b.dialCode.length - a.dialCode.length)) {
      if (phone.startsWith(country.dialCode)) {
        return {
          country,
          number: phone.slice(country.dialCode.length).trim(),
        };
      }
    }

    return { country: defaultCountry, number: phone.replace(/^\+/, '') };
  };

  const { country: selectedCountry, number: phoneNumber } = parsePhone(value);
  const [localCountry, setLocalCountry] = useState(selectedCountry);

  useEffect(() => {
    const parsed = parsePhone(value);
    setLocalCountry(parsed.country);
  }, [value]);

  const filteredCountries = search
    ? countries.filter(
        (c) =>
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.code.toLowerCase().includes(search.toLowerCase()) ||
          c.dialCode.includes(search)
      )
    : countries;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearch('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  const handleCountrySelect = (country: Country) => {
    setLocalCountry(country);
    onChange(`${country.dialCode} ${phoneNumber}`);
    setIsOpen(false);
    setSearch('');
  };

  const handleNumberChange = (newNumber: string) => {
    // Remove non-digit characters except spaces
    const cleanNumber = newNumber.replace(/[^\d\s]/g, '');
    onChange(`${localCountry.dialCode} ${cleanNumber}`);
  };

  return (
    <div className="w-full" ref={containerRef}>
      {label && (
        <label className="block text-sm font-medium text-text mb-1">
          {label}
          {required && <span className="text-error ml-0.5">*</span>}
        </label>
      )}
      <div className="relative flex">
        {/* Country Code Selector */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            'flex items-center gap-1 bg-background-secondary border border-r-0 rounded-l-md',
            'focus:outline-none focus:ring-2 focus:ring-primary focus:z-10',
            'transition-colors shrink-0',
            compact ? 'px-2 h-[30px]' : 'px-3 h-[42px]',
            error ? 'border-error' : 'border-border'
          )}
        >
          <span className={compact ? 'text-sm' : 'text-lg'}>{localCountry.flag}</span>
          <span className={cn('text-text-secondary', compact ? 'text-xs' : 'text-sm')}>{localCountry.dialCode}</span>
          <ChevronDown
            className={cn('w-3 h-3 text-text-secondary transition-transform', isOpen && 'rotate-180')}
          />
        </button>

        {/* Phone Number Input */}
        <input
          type="tel"
          value={phoneNumber}
          onChange={(e) => handleNumberChange(e.target.value)}
          maxLength={15}
          placeholder={placeholder}
          className={cn(
            'flex-1 bg-background-secondary border rounded-r-md',
            'text-text placeholder:text-text-tertiary',
            'focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent',
            'transition-colors min-w-0',
            compact ? 'px-3 h-[30px] text-sm' : 'px-4 h-[42px]',
            error ? 'border-error' : 'border-border'
          )}
        />

        {/* Dropdown */}
        {isOpen && (
          <div className={cn(
            'absolute z-50 left-0 w-72 bg-background border border-border rounded-md shadow-lg max-h-64 overflow-hidden',
            dropUp ? 'bottom-full mb-1' : 'top-full mt-1'
          )}>
            <div className="p-2 border-b border-border">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search countries..."
                  className="w-full pl-9 pr-3 py-2 bg-background-secondary border border-border rounded-md text-sm text-text placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>
            <div className="overflow-y-auto max-h-48">
              {filteredCountries.length === 0 ? (
                <div className="px-4 py-3 text-sm text-text-secondary">No countries found</div>
              ) : (
                filteredCountries.map((country) => (
                  <button
                    key={country.code}
                    type="button"
                    onClick={() => handleCountrySelect(country)}
                    className={cn(
                      'w-full px-4 py-2 flex items-center gap-3 hover:bg-background-secondary transition-colors text-left',
                      localCountry.code === country.code && 'bg-primary/10'
                    )}
                  >
                    <span className="text-lg">{country.flag}</span>
                    <span className="text-text flex-1">{country.name}</span>
                    <span className="text-sm text-text-secondary">{country.dialCode}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
      {error && <p className="mt-1 text-sm text-error">{error}</p>}
    </div>
  );
}
