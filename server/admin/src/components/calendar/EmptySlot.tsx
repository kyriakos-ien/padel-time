interface EmptySlotProps {
  time: string;
  onClick: () => void;
}

export default function EmptySlot({ time, onClick }: EmptySlotProps) {
  return (
    <div
      className="h-12 border-b border-border-light hover:bg-primary/5 cursor-pointer transition-colors group"
      onClick={onClick}
    >
      <div className="h-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
        <span className="text-xs text-primary font-medium">+ Book {time}</span>
      </div>
    </div>
  );
}
