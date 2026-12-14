import React from 'react';

export const BurningTreeAccent: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div className={`flex items-center justify-center gap-4 ${className}`} aria-hidden="true">
    <span className="h-px flex-1 bg-gradient-to-r from-transparent via-champagne-400/70 to-champagne-500" />
    <svg
      width="28"
      height="28"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="ornamentFlame" x1="20" y1="4" x2="20" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E8823F" />
          <stop offset="55%" stopColor="#D96B27" />
          <stop offset="100%" stopColor="#C89B3C" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="18" stroke="#C89B3C" strokeWidth="1" opacity="0.55" />
      <path
        d="M17.5 32C18.8 28.5 18.8 24.8 17.8 21.5C15.5 18.8 13.5 15.8 14.2 11.8C16 14.3 17.2 15.5 18.5 16C18.2 12 19.6 8 21.2 6C21.6 9.5 23 11.8 23.8 14C25 11.8 26.2 10.8 27.4 10C27.4 14.5 24.6 18.2 22.2 21.5C21.2 24.8 21.2 28.5 22.5 32H17.5Z"
        fill="url(#ornamentFlame)"
      />
    </svg>
    <span className="h-px flex-1 bg-gradient-to-l from-transparent via-champagne-400/70 to-champagne-500" />
  </div>
);
