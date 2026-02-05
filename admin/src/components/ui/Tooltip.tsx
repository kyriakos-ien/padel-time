import { cn } from '../../utils/cn';

interface TooltipProps {
  content: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom';
}

export default function Tooltip({ content, children, position = 'top' }: TooltipProps) {
  return (
    <div className="relative group inline-flex">
      {children}
      <span
        className={cn(
          'absolute left-1/2 -translate-x-1/2 px-2 py-1 text-xs font-medium text-white bg-gray-800 rounded whitespace-nowrap',
          'opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150 z-50',
          position === 'top' && 'bottom-full mb-1.5',
          position === 'bottom' && 'top-full mt-1.5'
        )}
      >
        {content}
      </span>
    </div>
  );
}
