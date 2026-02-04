import { useRef } from 'react';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { formatDisplayDate, formatDate, getNextDay, getPrevDay } from '../../utils/date';

interface DatePickerProps {
  date: Date;
  onDateChange: (date: Date) => void;
}

export default function DatePicker({ date, onDateChange }: DatePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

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

  return (
    <div className="flex items-center gap-4">
      <div className="flex items-center gap-1">
        <button
          onClick={goToPrev}
          className="p-2 rounded-lg hover:bg-background-tertiary transition-colors"
          title="Previous day"
        >
          <ChevronLeft className="w-5 h-5 text-text-secondary" />
        </button>
        <button
          onClick={goToNext}
          className="p-2 rounded-lg hover:bg-background-tertiary transition-colors"
          title="Next day"
        >
          <ChevronRight className="w-5 h-5 text-text-secondary" />
        </button>
      </div>

      <button
        onClick={openDatePicker}
        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-background-tertiary transition-colors group"
      >
        <Calendar className="w-5 h-5 text-text-secondary group-hover:text-primary" />
        <h2 className="text-lg font-semibold text-text">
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
    </div>
  );
}
