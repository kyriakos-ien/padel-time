interface IconProps {
  className?: string;
  size?: number;
}

export function PadelRacketIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Padel racket - solid face with holes */}
      <ellipse cx="12" cy="9" rx="7" ry="8" fill="currentColor" />
      {/* Holes in the racket */}
      <circle cx="9" cy="6" r="1.2" fill="white" />
      <circle cx="12" cy="6" r="1.2" fill="white" />
      <circle cx="15" cy="6" r="1.2" fill="white" />
      <circle cx="9" cy="9" r="1.2" fill="white" />
      <circle cx="12" cy="9" r="1.2" fill="white" />
      <circle cx="15" cy="9" r="1.2" fill="white" />
      <circle cx="10" cy="12" r="1.2" fill="white" />
      <circle cx="14" cy="12" r="1.2" fill="white" />
      {/* Handle */}
      <rect x="10.5" y="16" width="3" height="6" rx="1" fill="currentColor" />
    </svg>
  );
}

export function TennisRacketIcon({ className, size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Tennis racket - oval frame with strings */}
      <ellipse cx="12" cy="8" rx="6" ry="7" stroke="currentColor" strokeWidth="2" fill="none" />
      {/* Strings - horizontal */}
      <line x1="7" y1="5" x2="17" y2="5" stroke="currentColor" strokeWidth="0.5" />
      <line x1="6.5" y1="7" x2="17.5" y2="7" stroke="currentColor" strokeWidth="0.5" />
      <line x1="6.5" y1="9" x2="17.5" y2="9" stroke="currentColor" strokeWidth="0.5" />
      <line x1="7" y1="11" x2="17" y2="11" stroke="currentColor" strokeWidth="0.5" />
      {/* Strings - vertical */}
      <line x1="9" y1="2" x2="9" y2="14" stroke="currentColor" strokeWidth="0.5" />
      <line x1="11" y1="1.5" x2="11" y2="14.5" stroke="currentColor" strokeWidth="0.5" />
      <line x1="13" y1="1.5" x2="13" y2="14.5" stroke="currentColor" strokeWidth="0.5" />
      <line x1="15" y1="2" x2="15" y2="14" stroke="currentColor" strokeWidth="0.5" />
      {/* Handle */}
      <rect x="10.5" y="14" width="3" height="8" rx="1" fill="currentColor" />
    </svg>
  );
}
