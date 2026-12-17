import React from 'react';

export const BurningTreeAccent: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div className={`flex items-center justify-center gap-4 ${className}`} aria-hidden="true">
    <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#087F5B]/30 to-[#D6A84F]/70" />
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
          <stop offset="0%" stopColor="#13B981" />
          <stop offset="55%" stopColor="#087F5B" />
          <stop offset="100%" stopColor="#0756B8" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="18" stroke="#D6A84F" strokeWidth="1.25" opacity="0.7" />
      <path
        d="M17.5 32C18.8 28.5 18.8 24.8 17.8 21.5C15.5 18.8 13.5 15.8 14.2 11.8C16 14.3 17.2 15.5 18.5 16C18.2 12 19.6 8 21.2 6C21.6 9.5 23 11.8 23.8 14C25 11.8 26.2 10.8 27.4 10C27.4 14.5 24.6 18.2 22.2 21.5C21.2 24.8 21.2 28.5 22.5 32H17.5Z"
        fill="url(#ornamentFlame)"
      />
    </svg>
    <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#0756B8]/30 to-[#D6A84F]/70" />
  </div>
);
