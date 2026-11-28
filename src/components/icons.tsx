import type { DrinkType } from '../types';

export function Crown({ size = 22, label, className }: { size?: number; label?: string; className?: string }) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <svg width={size} height={size * 0.68} viewBox="0 0 44 30" className={className} {...a11y}>
      <path d="M3 26L1 6l11 9 10-14 10 14 11-9-2 20z" fill="#FFD54A" stroke="#7A4A00" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="22" cy="18" r="3" fill="#FF2E7A" />
    </svg>
  );
}

// ロゴ上の宝石付き王冠
export function JewelCrown({ size = 64, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size * 0.68} viewBox="0 0 44 30" className={className} aria-hidden>
      <path d="M3 26L1 6l11 9 10-14 10 14 11-9-2 20z" fill="#FFD54A" stroke="#7A4A00" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="22" cy="18" r="3.2" fill="#FF2E7A" stroke="#FFFFFF" strokeWidth=".6" />
      <circle cx="11" cy="20" r="2" fill="#2EE6FF" />
      <circle cx="33" cy="20" r="2" fill="#2EE6FF" />
      <path d="M3 29h38" stroke="#FFD54A" strokeWidth="2.4" />
    </svg>
  );
}

type IconProps = { size?: number; color?: string; strokeWidth?: number };

export function DrinkIcon({ type, size = 24, color = 'currentColor', strokeWidth = 2 }: IconProps & { type: DrinkType }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  switch (type) {
    case 'beer':
      return <svg {...common}><path d="M5 8h10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" /><path d="M15 11h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2" /><path d="M5 8a3 3 0 0 1 5-2 3 3 0 0 1 5 2" /></svg>;
    case 'highball':
      return <svg {...common}><path d="M7 3h10l-1.5 18h-7z" /><path d="M8 9h8" /></svg>;
    case 'sour':
      return <svg {...common}><circle cx="12" cy="12" r="8" /><path d="M12 4v16" /><path d="M4 12h16" /><path d="M6.5 6.5l11 11" /><path d="M17.5 6.5l-11 11" /></svg>;
    default:
      return <svg {...common}><path d="M7 3h10c0 5-2 8-5 8s-5-3-5-8z" /><path d="M12 11v8" /><path d="M8 21h8" /></svg>;
  }
}

export function TableIcon({ size = 32, color = 'currentColor' }: IconProps) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8" /><path d="M12 16v4" /></svg>;
}

export function ChartIcon({ size = 32, color = 'currentColor' }: IconProps) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></svg>;
}

export function TrophyIcon({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.06} viewBox="0 0 64 68" aria-hidden style={{ filter: 'drop-shadow(0 0 12px rgba(255,213,74,0.9))' }}>
      <path d="M16 4h32v14a16 16 0 0 1-32 0z" fill="#FFD54A" stroke="#7A4A00" strokeWidth="2" />
      <path d="M16 10H6a10 10 0 0 0 10 14M48 10h10a10 10 0 0 1-10 14" fill="none" stroke="#FFD54A" strokeWidth="4" />
      <path d="M28 34h8v14h-8z" fill="#C98A0A" />
      <path d="M18 52h28v8H18z" fill="#FFD54A" stroke="#7A4A00" strokeWidth="2" />
      <circle cx="32" cy="16" r="5" fill="#FF2E7A" stroke="#FFFFFF" strokeWidth="1" />
    </svg>
  );
}

// 宝石色（凡例と揃える）
export const GEM_COLOR: Record<DrinkType, string> = {
  beer: 'var(--gem-beer)',
  highball: 'var(--gem-highball)',
  sour: 'var(--gem-sour)',
  other: 'var(--gem-other)',
};
