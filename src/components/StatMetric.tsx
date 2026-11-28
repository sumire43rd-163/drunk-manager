import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: ReactNode;        // 単位込みで渡す（例: formatYen(x)、<>{n}<span>回</span></>）
  accent?: boolean;        // true で値を金のクローム文字に
  caption?: string;        // 任意の補足行
  size?: 'lg' | 'md';      // lg=2.6rem(既定) / md=2rem
}

export function StatMetric({ label, value, accent, caption, size = 'lg' }: Props) {
  return (
    <div className="text-center">
      <div className="text-muted" style={{ fontSize: '0.75rem' }}>{label}</div>
      <div className={`num${accent ? ' chrome chrome-shadow' : ''}`} style={{ fontSize: size === 'lg' ? '2.6rem' : '2rem', lineHeight: 1.15 }}>
        {value}
      </div>
      {caption && <div className="text-muted" style={{ marginTop: '0.15rem', fontSize: '0.85rem' }}>{caption}</div>}
    </div>
  );
}
