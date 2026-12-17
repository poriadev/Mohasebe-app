import React from 'react';

/**
 * آیکون تسبیح (Hugeicons Tasbih)
 */
export function TasbihIcon({ size = 22, className = '', filled = true }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
    >
      <g
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M15.707 3.728a1.73 1.73 0 1 1-3.459.002a1.73 1.73 0 0 1 3.459-.002Zm-4.428 1.829a1.73 1.73 0 1 1-3.459.001a1.73 1.73 0 0 1 3.459-.001Zm-1.832 4.452a1.73 1.73 0 1 1-3.458.001a1.73 1.73 0 0 1 3.458-.001Zm1.813 4.436a1.73 1.73 0 1 1-3.458.002a1.73 1.73 0 0 1 3.459-.002Zm4.45 1.848a1.73 1.73 0 1 1-3.458.001a1.73 1.73 0 0 1 3.459-.001Zm4.451-1.848a1.73 1.73 0 1 1-3.459.002a1.73 1.73 0 0 1 3.46-.002Zm1.837-4.436a1.73 1.73 0 1 1-3.458 0a1.73 1.73 0 0 1 3.458 0Zm-1.837-4.438a1.73 1.73 0 1 1-3.459.002a1.73 1.73 0 0 1 3.46-.002Z"
          fill={filled ? 'currentColor' : 'none'}
        />
        <path
          d="m7.759 14.847l-4.872 2.454c-.727.395-1.16.852-.687 1.698c.2.37.622.992 1.23 1.603m5.717-4.368l-2.448 4.857c-.55 1.09-1.076.964-1.509.809a6.7 6.7 0 0 1-1.76-1.298m0 0l1.675-1.709"
          fill={filled ? 'currentColor' : 'none'}
          fillOpacity={filled ? 0.3 : 0}
        />
      </g>
    </svg>
  );
}
