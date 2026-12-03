import React from 'react';

// Transit-line colours shared by map markers, route bars and legends
export const LINE_COLORS = ['#E5482A', '#2B48D8', '#E9A90C', '#1C7F55', '#8A3A86', '#11849A'];

export function Logo({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="6" fill="#17150F" />
      <path d="M6 9 L16 16" stroke="#E5482A" strokeWidth="3" strokeLinecap="round" />
      <path d="M26 9 L16 16" stroke="#2B48D8" strokeWidth="3" strokeLinecap="round" />
      <path d="M16 26 L16 16" stroke="#E9A90C" strokeWidth="3" strokeLinecap="round" />
      <circle cx="16" cy="16" r="4" fill="#F3EEE3" stroke="#F3EEE3" />
    </svg>
  );
}
