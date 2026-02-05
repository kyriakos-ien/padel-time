import { useEffect } from 'react';

interface CalendarKeyboardOptions {
  onNewBooking?: () => void;
  disabled?: boolean;
}

export function useCalendarKeyboard(
  date: Date,
  onDateChange: (date: Date) => void,
  options: CalendarKeyboardOptions = {}
) {
  const { onNewBooking, disabled } = options;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Skip if disabled (modal/sidebar open)
      if (disabled) return;

      // Skip if user is typing in an input/textarea/select
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      switch (e.key) {
        case 'ArrowLeft': {
          e.preventDefault();
          const prev = new Date(date);
          prev.setDate(prev.getDate() - 1);
          onDateChange(prev);
          break;
        }
        case 'ArrowRight': {
          e.preventDefault();
          const next = new Date(date);
          next.setDate(next.getDate() + 1);
          onDateChange(next);
          break;
        }
        case 't': {
          onDateChange(new Date());
          break;
        }
        case 'n': {
          onNewBooking?.();
          break;
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [date, onDateChange, onNewBooking, disabled]);
}
