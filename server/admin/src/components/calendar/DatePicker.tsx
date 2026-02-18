import { useRef, useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Calendar, ChevronsUpDown } from 'lucide-react';
import { addDays, nextMonday, nextSaturday, isSameDay, getDay, startOfWeek } from 'date-fns';
import { formatDisplayDate, formatDate, getNextDay, getPrevDay } from '../../utils/date';
import Tooltip from '../ui/Tooltip';

interface DatePickerProps {
  date: Date;
  onDateChange: (date: Date) => void;
}

function getPresets(current: Date) {
  const today = new Date();
  const tomorrow = addDays(today, 1);
  const dayOfWeek = getDay(today); // 0=Sun, 1=Mon, ...

  // "This Monday" = the Monday of the current week (could be past or today)
  const thisMonday = startOfWeek(today, { weekStartsOn: 1 });
  // "Next Monday" = the upcoming Monday (always in the future)
  const nextMon = nextMonday(today);
  // "This Saturday" = if today is before Saturday, the coming Saturday of this week; otherwise next Saturday
  const thisSaturday = dayOfWeek === 6 ? today : (dayOfWeek === 0 ? addDays(today, 6) : nextSaturday(today));

  const presets: { label: string; date: Date }[] = [];

  if (!isSameDay(current, today)) {
    presets.push({ label: 'Today', date: today });
  }
  if (!isSameDay(current, tomorrow)) {
    presets.push({ label: 'Tomorrow', date: tomorrow });
  }
  if (!isSameDay(current, thisMonday) && !isSameDay(thisMonday, today) && thisMonday > today) {
    presets.push({ label: 'This Monday', date: thisMonday });
  }
  if (!isSameDay(current, nextMon)) {
    presets.push({ label: 'Next Monday', date: nextMon });
  }
  if (!isSameDay(current, thisSaturday) && !isSameDay(thisSaturday, today)) {
    presets.push({ label: 'This Saturday', date: thisSaturday });
  }

  return presets;
}

export default function DatePicker({ date, onDateChange }: DatePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [presetsOpen, setPresetsOpen] = useState(false);

  const goToToday = () => onDateChange(new Date());
  const goToPrev = () => onDateChange(getPrevDay(date));
  const goToNext = () => onDateChange(getNextDay(date));

  const handleDateSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedDate = new Date(e.target.value + 'T00:00:00');
    if (!isNaN(selectedDate.getTime())) {
      onDateChange(selectedDate);
    }
  };

  const openDatePicker = () => {
    inputRef.current?.showPicker();
  };

  const isToday = formatDate(date) === formatDate(new Date());
  const presets = getPresets(date);

  // Close dropdown on outside click
  useEffect(() => {
    if (!presetsOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setPresetsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [presetsOpen]);

  return (
    <div className="flex items-center gap-1 sm:gap-4 flex-wrap">
      <div className="flex items-center gap-1">
        <Tooltip content="Previous day">
          <button
            onClick={goToPrev}
            className="p-2 rounded-lg hover:bg-background-tertiary transition-colors"
          >
            <ChevronLeft className="w-5 h-5 text-text-secondary" />
          </button>
        </Tooltip>
        <Tooltip content="Next day">
          <button
            onClick={goToNext}
            className="p-2 rounded-lg hover:bg-background-tertiary transition-colors"
          >
            <ChevronRight className="w-5 h-5 text-text-secondary" />
          </button>
        </Tooltip>
      </div>

      <button
        onClick={openDatePicker}
        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-background-tertiary transition-colors group"
      >
        <Calendar className="w-5 h-5 text-text-secondary group-hover:text-primary" />
        <h2 className="text-base sm:text-lg font-semibold text-text">
          {formatDisplayDate(date)}
        </h2>
      </button>

      <input
        ref={inputRef}
        type="date"
        value={formatDate(date)}
        onChange={handleDateSelect}
        className="sr-only"
      />

      {!isToday && (
        <button
          onClick={goToToday}
          className="px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/10 rounded-md transition-colors"
        >
          Today
        </button>
      )}

      {/* Jump-to presets — hidden on mobile */}
      {presets.length > 0 && (
        <div className="relative hidden sm:block" ref={dropdownRef}>
          <button
            onClick={() => setPresetsOpen(!presetsOpen)}
            className="flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-text-secondary hover:bg-background-tertiary rounded-md transition-colors"
          >
            <ChevronsUpDown className="w-4 h-4" />
            Jump to
          </button>

          {presetsOpen && (
            <div className="absolute top-full mt-1 right-0 bg-white border border-border rounded-lg shadow-lg py-1 z-50 min-w-[140px]">
              {presets.map((preset) => (
                <button
                  key={preset.label}
                  onClick={() => {
                    onDateChange(preset.date);
                    setPresetsOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-sm text-text hover:bg-background-secondary transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
