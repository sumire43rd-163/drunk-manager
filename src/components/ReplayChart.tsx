import { useMemo, useState } from 'react';
import type { PointerEvent } from 'react';
import type { Member } from '../types';
import { buildReplay } from '../lib/replay';

// dataviz の既定カテゴリ配色（ダーク段）。地 #1e0a26 上で検証済み。色は席順で固定し、順位で塗り替えない
const COLORS = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#0ca30c', '#9085e9', '#e66767'];
const W = 320, H = 190, L = 26, R = 58, T = 10, B = 22;

const hhmm = (t: number) => new Date(t).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });

function cupsAt(points: { t: number; cups: number }[], t: number): number {
  let c = 0;
  for (const p of points) { if (p.t > t) break; c = p.cups; }
  return c;
}

interface Props {
  members: Member[];
  startTime: string;
  /** 進行中なら現在時刻を渡す */
  endTime: string;
}

export function ReplayChart({ members, startTime, endTime }: Props) {
  const replay = useMemo(() => buildReplay(members, startTime, endTime), [members, startTime, endTime]);
  const [hover, setHover] = useState<number | null>(null);
  if (!replay) return null;

  const { start, end, series, leadChanges } = replay;
  const color = (id: string) => COLORS[Math.max(0, members.findIndex((m) => m.id === id)) % COLORS.length];
  const maxCups = Math.max(1, ...series.map((s) => s.points[s.points.length - 1].cups));
  const x = (t: number) => L + ((t - start) / (end - start)) * (W - L - R);
  const y = (c: number) => T + (1 - c / maxCups) * (H - T - B);
  const step = maxCups <= 5 ? 1 : maxCups <= 12 ? 2 : 5;
  const yTicks = Array.from({ length: Math.floor(maxCups / step) + 1 }, (_, i) => i * step);
  const xTicks: number[] = [];
  for (let h = new Date(start).setMinutes(0, 0, 0) + 3_600_000; h < end; h += 3_600_000) xTicks.push(h);

  const path = (pts: { t: number; cups: number }[]) => {
    let d = `M${x(pts[0].t).toFixed(1)},${y(0).toFixed(1)}`;
    pts.slice(1).forEach((p) => { d += `H${x(p.t).toFixed(1)}V${y(p.cups).toFixed(1)}`; });
    return `${d}H${x(end).toFixed(1)}`;
  };

  // 線の端の名前が重ならないよう、最終杯数の順に最低11px離す
  const labels = series
    .map((s) => ({ id: s.id, name: s.name, cups: s.points[s.points.length - 1].cups, y: y(s.points[s.points.length - 1].cups) }))
    .sort((a, b) => a.y - b.y);
  labels.forEach((l, i) => { if (i > 0 && l.y - labels[i - 1].y < 11) l.y = labels[i - 1].y + 11; });

  function onMove(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const t = start + ((px - L) / (W - L - R)) * (end - start);
    setHover(Math.min(end, Math.max(start, t)));
  }

  const readout = hover === null ? null : series
    .map((s) => ({ s, c: cupsAt(s.points, hover) }))
    .sort((a, b) => b.c - a.c);

  return (
    <div className="flex flex-col" style={{ gap: 8 }}>
      <div className="legend" aria-label="色と人の対応">
        {series.map((s) => <span key={s.id}><i style={{ background: color(s.id) }} />{s.name}</span>)}
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={`杯数の推移。最終：${labels.map((l) => `${l.name}${l.cups}杯`).join('、')}`}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        style={{ touchAction: 'pan-y', display: 'block' }}
      >
        {yTicks.map((c) => (
          <g key={c}>
            <line x1={L} x2={W - R} y1={y(c)} y2={y(c)} stroke="rgba(255,255,255,0.08)" />
            <text x={L - 6} y={y(c) + 3} fill="var(--text-faint)" fontSize="9" textAnchor="end">{c}</text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t} x={x(t)} y={H - 6} fill="var(--text-faint)" fontSize="9" textAnchor="middle">{new Date(t).getHours()}時</text>
        ))}
        {series.map((s) => (
          <path key={s.id} d={path(s.points)} fill="none" stroke={color(s.id)} strokeWidth="2" strokeLinejoin="round" />
        ))}
        {labels.map((l) => (
          <g key={l.id}>
            <circle cx={x(end)} cy={y(l.cups)} r="3" fill={color(l.id)} stroke="#1e0a26" strokeWidth="2" />
            <text x={x(end) + 7} y={l.y + 3} fill="var(--text-primary)" fontSize="10" fontWeight="700">{l.name} {l.cups}</text>
          </g>
        ))}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="rgba(255,255,255,0.45)" strokeDasharray="3 3" />}
      </svg>
      <p style={{ fontSize: '0.75rem', minHeight: '1.3em' }} aria-live="polite">
        {readout
          ? <><span className="num" style={{ color: 'var(--accent-bright)' }}>{hhmm(hover!)}</span>　{readout.map(({ s, c }) => `${s.name} ${c}`).join('・')}</>
          : <span className="text-muted">グラフをなぞるとその時刻の杯数</span>}
      </p>
      {leadChanges.length > 0 && (
        <ol className="flex flex-col" style={{ listStyle: 'none', gap: 2 }}>
          {leadChanges.map((c, i) => (
            <li key={`${c.t}-${c.id}`} style={{ fontSize: '0.8rem', display: 'flex', gap: 10 }}>
              <span className="num text-muted" style={{ width: 44 }}>{hhmm(c.t)}</span>
              <span><span className="disp">{c.name}</span>{i === 0 ? 'が先陣を切る' : 'が首位に立つ'}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="text-muted" style={{ fontSize: '0.66rem' }}>1杯ごとの記録から描画（後から直した杯数は含まない）</p>
    </div>
  );
}
