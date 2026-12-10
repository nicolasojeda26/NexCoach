import React, { createContext, useContext } from 'react';
import { DEFAULT_BRANDING } from '../domain/custom.js';

// Marca activa (la del profe). La provee App.
export const BrandContext = createContext({ ...DEFAULT_BRANDING, coachName: '' });
export const useBrand = () => useContext(BrandContext);

const BRAND = { stopColor: 'rgb(var(--c-brand))' };
const BRAND_DARK = { stopColor: 'rgb(var(--c-brand-500))' };
const ACCENT = { stopColor: 'rgb(var(--c-accent))' };

function Emblem({ size = 'w-7 h-7' }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className={size} aria-hidden="true">
      <defs>
        <linearGradient id="logo-emblem-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style={BRAND} />
          <stop offset="60%" style={BRAND_DARK} />
          <stop offset="100%" style={ACCENT} />
        </linearGradient>
      </defs>
      <polygon points="24,3 43,14 43,34 24,45 5,34 5,14" style={{ fill: '#090f1d' }} stroke="url(#logo-emblem-grad)" strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M16 32V16L26 28V16M32 16V32" stroke="url(#logo-emblem-grad)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="24" r="3" style={{ fill: '#ffffff' }} />
    </svg>
  );
}

// Logo propio del profe (imagen) o el emblema de NexCoach.
export function BrandMark({ className = 'w-11 h-11', imgClass = 'w-full h-full' }) {
  const brand = useBrand();
  if (brand.logoUrl) {
    return (
      <div className={`relative rounded-2xl overflow-hidden bg-dark-900 border border-volt/30 flex items-center justify-center shrink-0 ${className}`}>
        <img src={brand.logoUrl} alt="" className={`${imgClass} object-contain`} />
      </div>
    );
  }
  return (
    <div className={`relative rounded-2xl bg-[#090f1d] border border-volt/30 flex items-center justify-center shadow-lg shadow-volt/20 shrink-0 ${className}`}>
      <Emblem />
    </div>
  );
}

export default function Logo({ variant = 'full', className = '' }) {
  const brand = useBrand();
  if (variant === 'icon') return <BrandMark className={`w-10 h-10 ${className}`} />;

  const name = brand.appName || DEFAULT_BRANDING.appName;
  const isDefaultName = name === DEFAULT_BRANDING.appName;
  const tagline = brand.tagline?.trim() || (brand.coachName ? brand.coachName : '');

  return (
    <div className={`flex items-center gap-2 sm:gap-3 min-w-0 ${className}`}>
      <div className="relative group shrink-0">
        <div className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-volt/40 to-cyber/30 blur-md opacity-70 group-hover:opacity-100 transition-opacity" />
        <BrandMark />
      </div>
      <div className="flex flex-col min-w-0">
        <span className="text-lg font-black tracking-tighter text-white uppercase font-display leading-none truncate" data-testid="brand-name">
          {isDefaultName ? <>NEX<span className="text-volt">COACH</span></> : name}
        </span>
        {tagline && (
          <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase mt-0.5 truncate">
            {tagline}
          </span>
        )}
      </div>
    </div>
  );
}
