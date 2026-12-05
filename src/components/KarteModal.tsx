import { useState } from 'react';
import type { ReactNode } from 'react';
import { BEER_CAN_GRAMS, DRINK_TYPES } from '../constants';
import type { Karte, MemberMetrics } from '../lib/titles';
import { formatYen } from '../lib/format';
import { BADGES } from '../lib/badges';
import type { BadgeId, Unlocked } from '../lib/badges';

interface Props {
  karte: Karte;
  all: MemberMetrics[];
  periodLabel: string;
  badges: Unlocked;
  onClose: () => void;
}

export function KarteModal({ karte, all, periodLabel, badges, onClose }: Props) {
  const [back, setBack] = useState(false);
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`${karte.metrics.name} のカルテ`}
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 400, width: '100%', maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}
      >
        <div className="flex justify-between items-center">
          <span className="text-muted" style={{ fontSize: '0.8rem' }}>{periodLabel}のカルテ</span>
          <button onClick={onClose} className="btn btn-sm">閉じる</button>
        </div>
        <button
          type="button"
          className="karte-frame"
          onClick={() => setBack((b) => !b)}
          aria-label={back ? '表に戻す' : '裏返して全指標を見る'}
          style={{ border: 'none', textAlign: 'left', color: 'inherit', font: 'inherit', cursor: 'pointer' }}
        >
          {back ? <Back key="back" karte={karte} all={all} /> : <Front key="front" karte={karte} />}
        </button>
        <Badges unlocked={badges} />
      </section>
    </div>
  );
}

function Badges({ unlocked }: { unlocked: Unlocked }) {
  const [picked, setPicked] = useState<BadgeId | null>(null);
  const count = BADGES.filter((b) => unlocked[b.id]).length;
  const def = BADGES.find((b) => b.id === picked);
  const at = picked ? unlocked[picked] : undefined;
  return (
    <div className="glass" style={{ padding: '12px 12px 10px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="flex justify-between items-baseline">
        <span className="karte-sec" style={{ marginTop: 0 }}>実績（通算）</span>
        <span className="num chrome" style={{ fontSize: '1rem' }}>{count}<span className="text-muted" style={{ fontSize: '0.75rem' }}> / {BADGES.length}</span></span>
      </div>
      <div className="badge-grid">
        {BADGES.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`badge-chip${unlocked[b.id] ? '' : ' locked'}`}
            aria-pressed={picked === b.id}
            aria-label={`${b.name}（${unlocked[b.id] ? '解除済み' : '未解除'}）`}
            onClick={() => setPicked(picked === b.id ? null : b.id)}
          >
            {b.name}
          </button>
        ))}
      </div>
      <p style={{ fontSize: '0.75rem', minHeight: '1.2em' }} aria-live="polite">
        {def ? <>{def.cond}・<span style={{ color: at ? 'var(--accent-bright)' : 'var(--text-faint)' }}>{at ? `${fmtDate(at)} に解除` : '未解除'}</span></> : <span className="text-muted">タップで条件と解除日</span>}
      </p>
    </div>
  );
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

function Front({ karte }: { karte: Karte }) {
  return (
    <div className="karte-inner">
      <div className="flex justify-between items-center">
        <span className="disp" style={{ fontSize: '1.7rem' }}>{karte.metrics.name}</span>
        <span className="num chrome chrome-shadow" style={{ fontSize: '1.6rem' }}>{karte.rarity}</span>
      </div>
      <p className="disp neon-text" style={{ marginTop: -6, fontSize: '1rem' }}>{karte.typeName}</p>
      <Radar karte={karte} />
      <div className="flex flex-col" style={{ gap: 6 }}>
        {karte.neta.map((n) => (
          <div key={n.big} className="karte-neta">
            <span className="chrome" style={{ fontWeight: 900, fontSize: '1.15rem' }}>{n.big}</span>
            <span className="text-muted" style={{ fontSize: '0.78rem' }}>{n.caption}</span>
          </div>
        ))}
      </div>
      {karte.titles.length > 0 && (
        <p style={{ fontSize: '0.78rem', color: 'var(--accent-bright)' }}>保持する称号：{karte.titles.join('・')}</p>
      )}
      <p className="text-muted text-center" style={{ fontSize: '0.72rem' }}>タップで裏返す（全指標）</p>
    </div>
  );
}

function Radar({ karte }: { karte: Karte }) {
  const cx = 90, cy = 90, r = 70;
  const point = (i: number, ratio: number) => {
    const a = (-90 + i * 60) * (Math.PI / 180);
    return `${(cx + Math.cos(a) * r * ratio).toFixed(1)},${(cy + Math.sin(a) * r * ratio).toFixed(1)}`;
  };
  const ring = (ratio: number) => karte.axes.map((_, i) => point(i, ratio)).join(' ');
  const shape = karte.axes.map((a, i) => point(i, Math.max(a.ratio, 0.04))).join(' ');
  const label = karte.axes.map((a) => `${a.label}${Math.round(a.ratio * 100)}`).join('、');
  return (
    <svg viewBox="-24 -14 228 208" width="100%" height="190" role="img" aria-label={`能力値（グループ最大を100）：${label}`}>
      <polygon points={ring(1)} fill="none" stroke="rgba(255,213,74,.35)" />
      <polygon points={ring(0.5)} fill="none" stroke="rgba(255,213,74,.2)" />
      <polygon points={shape} fill="rgba(255,213,74,.35)" stroke="#ffd54a" strokeWidth="2" />
      {karte.axes.map((a, i) => {
        const ang = (-90 + i * 60) * (Math.PI / 180);
        return (
          <text key={a.label} x={cx + Math.cos(ang) * 88} y={cy + Math.sin(ang) * 86 + 4} fill="#e8d3e4" fontSize="11" textAnchor="middle">
            {a.label}
          </text>
        );
      })}
    </svg>
  );
}

const round1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1);
const pct = (v: number) => `${Math.round(v * 100)}%`;

interface RowDef {
  label: string;
  value: (m: MemberMetrics) => number | null;
  format: (v: number, m: MemberMetrics) => ReactNode;
  /** 小さいほど右（＝すごい側）に置く */
  lowerIsBetter?: boolean;
}

const SECTIONS: { title: string; rows: RowDef[]; note?: string }[] = [
  {
    title: '量',
    rows: [
      { label: '通算杯数', value: (m) => m.cups, format: (v) => `${v}杯` },
      { label: '飲んだ総量', value: (m) => m.volumeMl, format: (v) => <>{(v / 1000).toFixed(1)}L<Sub>2Lペット{Math.round(v / 2000)}本分</Sub></> },
      { label: '肝臓（純アルコール）', value: (m) => m.alcoholG, format: (v) => <>{Math.round(v)}g<Sub>缶ビール{Math.round(v / BEER_CAN_GRAMS)}本分</Sub></> },
      { label: '1軒あたり', value: (m) => m.perParty, format: (v) => `${round1(v)}杯` },
      { label: '1夜あたり', value: (m) => m.perNight, format: (v) => `${round1(v)}杯` },
    ],
  },
  {
    title: 'ペース',
    note: '1杯ごとの記録がある回だけで計算',
    rows: [
      { label: '1時間あたり', value: (m) => m.pace, format: (v) => `${round1(v)}杯` },
      { label: '2杯目までの時間', value: (m) => m.secondDrinkMin, format: (v) => `${Math.round(v)}分`, lowerIsBetter: true },
      { label: '後半の勢い', value: (m) => m.lateBoost, format: (v) => <>{v >= 0 ? '+' : ''}{pct(v)}<Sub>{v >= 0 ? '加速' : '失速'}</Sub></> },
      { label: 'ラスト30分', value: (m) => m.lastSpurt, format: (v) => `${round1(v)}杯` },
    ],
  },
  {
    title: '好み・出没',
    rows: [
      { label: 'メガ率', value: (m) => m.megaRate, format: (v) => pct(v) },
      { label: '出席率', value: (m) => m.attendance, format: (v, m) => <>{pct(v)}<Sub>{m.attended}回</Sub></> },
      { label: '連続出場', value: (m) => m.streak, format: (v, m) => <>{v}回<Sub>最長{m.bestStreak}回</Sub></> },
    ],
  },
  {
    title: 'お金',
    rows: [
      { label: '支払額', value: (m) => m.paid, format: (v) => formatYen(v) },
      { label: '1杯あたり', value: (m) => m.yenPerCup, format: (v) => formatYen(Math.round(v)), lowerIsBetter: true },
    ],
  },
  {
    title: '自己ベスト',
    rows: [
      { label: '1軒で', value: (m) => m.bestParty, format: (v) => `${v}杯` },
      { label: '1晩で', value: (m) => m.bestNight, format: (v) => `${v}杯` },
    ],
  },
];

function Sub({ children }: { children: ReactNode }) {
  return <span className="text-muted" style={{ fontSize: '0.7rem', fontWeight: 500, marginLeft: 6 }}>{children}</span>;
}

function Back({ karte, all }: { karte: Karte; all: MemberMetrics[] }) {
  const me = karte.metrics;
  const shares = DRINK_TYPES.filter((d) => me.typeShare[d.id] > 0);
  return (
    <div className="karte-inner" style={{ gap: 0 }}>
      <div className="flex justify-between items-center">
        <span className="disp" style={{ fontSize: '1.3rem' }}>{me.name}</span>
        <span className="text-muted" style={{ fontSize: '0.72rem' }}>金の点＝{me.name}・灰の点＝ほかの人</span>
      </div>

      <p className="karte-sec">好きな種類</p>
      <div style={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', margin: '8px 0 4px' }} aria-hidden>
        {shares.map((d) => <span key={d.id} style={{ width: pct(me.typeShare[d.id]), background: `var(--gem-${d.id})` }} />)}
      </div>
      <p style={{ fontSize: '0.75rem' }}>{shares.map((d) => `${d.name} ${pct(me.typeShare[d.id])}`).join('・')}</p>

      {SECTIONS.map((s) => (
        <div key={s.title}>
          <p className="karte-sec">{s.title}</p>
          {s.note && <p className="text-muted" style={{ fontSize: '0.68rem' }}>{s.note}</p>}
          {s.rows.map((row) => <MetricRow key={row.label} row={row} me={me} all={all} />)}
        </div>
      ))}

      <p className="karte-sec">人間関係</p>
      <div className="karte-row">
        <div className="flex justify-between items-baseline">
          <span style={{ fontSize: '0.8rem' }}>シンクロ相手</span>
          <span style={{ fontWeight: 700, color: me.syncPartner ? 'var(--neon)' : 'var(--text-faint)' }}>
            {me.syncPartner ? me.syncPartner.name : '一緒に5回飲むと分かる'}
          </span>
        </div>
      </div>
      <p className="text-muted text-center" style={{ fontSize: '0.72rem', marginTop: 10 }}>タップで表に戻す</p>
    </div>
  );
}

function MetricRow({ row, me, all }: { row: RowDef; me: MemberMetrics; all: MemberMetrics[] }) {
  const v = row.value(me);
  const vals = all.map((m) => ({ id: m.id, v: row.value(m) })).filter((x): x is { id: string; v: number } => x.v !== null);
  const min = Math.min(...vals.map((x) => x.v));
  const max = Math.max(...vals.map((x) => x.v));
  const pos = (x: number) => {
    const t = max === min ? 0.5 : (x - min) / (max - min);
    return `${(row.lowerIsBetter ? 1 - t : t) * 100}%`;
  };
  return (
    <div className="karte-row">
      <div className="flex justify-between items-baseline">
        <span style={{ fontSize: '0.8rem' }}>{row.label}</span>
        <span style={{ fontWeight: 700 }}>{v === null ? <span className="text-muted" style={{ fontWeight: 500, fontSize: '0.78rem' }}>記録待ち</span> : row.format(v, me)}</span>
      </div>
      {v !== null && vals.length > 1 && (
        <div className="dot-track" aria-hidden>
          {vals.filter((x) => x.id !== me.id).map((x) => <i key={x.id} style={{ left: pos(x.v) }} />)}
          <i className="me" style={{ left: pos(v) }} />
        </div>
      )}
    </div>
  );
}
