import type { Party } from '../types';
import { formatYen } from '../lib/format';
import { emptyDrinks, rosterOf } from '../lib/party';
import { megaTotal, pureAlcoholGrams, beerCans } from '../lib/alcohol';
import { useApp } from '../context/AppContext';
import { weightedCups } from '../lib/station';
import { MEGA_VOLUME_FACTOR } from '../constants';

interface MemberStat {
  name: string;
  totalDrinks: number;
  drinks: { beer: number; highball: number; sour: number; other: number };
  amount: number;
  megaCups: number;
  pureAlcohol: number;
}

export function getMemberStats(historyArray: Party[], roster: { id: string; name: string }[]): MemberStat[] {
  const stats: Record<string, MemberStat> = {};
  roster.forEach((m) => {
    stats[m.id] = { name: m.name, totalDrinks: 0, drinks: emptyDrinks(), amount: 0, megaCups: 0, pureAlcohol: 0 };
  });

  historyArray.forEach((p) => {
    p.members?.forEach((m) => {
      if (!stats[m.id]) return;
      // メガは2杯として数える（totalDrinks は通常杯だけでメガを含まない）
      stats[m.id].totalDrinks += weightedCups(m);
      for (const key of ['beer', 'highball', 'sour', 'other'] as const) {
        stats[m.id].drinks[key] += (m.drinks?.[key] || 0) + (m.megaDrinks?.[key] || 0) * MEGA_VOLUME_FACTOR;
      }
      stats[m.id].megaCups += megaTotal(m);
      stats[m.id].pureAlcohol += pureAlcoholGrams(m);
    });
    if (p.memberAmounts) {
      Object.entries(p.memberAmounts).forEach(([mId, amt]) => {
        if (stats[mId]) stats[mId].amount += amt;
      });
    }
  });

  // 飲んだ杯数の多い順。同数なら金額が多い方を上に。
  return Object.values(stats).sort((a, b) => b.totalDrinks - a.totalDrinks || b.amount - a.amount);
}

const LEGEND = [
  { key: 'beer', label: 'ビール' },
  { key: 'highball', label: 'ハイボール' },
  { key: 'sour', label: 'サワー' },
  { key: 'other', label: 'その他' },
] as const;

// 色だけでは種類が一瞬で分からないので、凡例を見出しの下に常に出す
export function DrinkLegend() {
  return (
    <div className="legend" aria-label="色と種類の対応">
      {LEGEND.map((l) => (
        <span key={l.key}><i style={{ background: `var(--gem-${l.key})` }} />{l.label}</span>
      ))}
    </div>
  );
}

export function MemberStatsList({ historyArray, title = '番付' }: { historyArray: Party[]; title?: string }) {
  const { state } = useApp();
  const statsArray = getMemberStats(historyArray, rosterOf(state.groupInfo));
  if (statsArray.every((m) => m.amount === 0 && m.totalDrinks === 0 && m.pureAlcohol === 0)) return null;

  return (
    <section className="panel-gold mb-4" style={{ padding: '14px 16px 4px' }}>
      <h3 className="text-center" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>{title}（杯数の多い順）</h3>
      <div style={{ marginTop: 6 }}><DrinkLegend /></div>
      <div className="flex flex-col">
        {statsArray.map((m, i) => (
          <div key={m.name} style={{ display: 'flex', flexDirection: 'column', gap: 7, padding: '12px 0', borderBottom: '1px solid rgba(255,213,74,0.25)' }}>
            <div className="flex justify-between items-center">
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className={`medal medal-${i < 3 && m.totalDrinks > 0 ? i + 1 : 0}`} aria-label={`${i + 1}位`}>{i < 3 && m.totalDrinks > 0 ? i + 1 : ''}</span>
                <span className="disp" style={{ fontSize: '1rem' }}>{m.name}</span>
              </span>
              <span className="chrome num" style={{ fontSize: '1.1rem' }}>{formatYen(m.amount)}</span>
            </div>
            <div className="flex justify-between items-center" style={{ fontSize: '0.82rem', background: 'rgba(0,0,0,0.3)', padding: '7px 10px', borderRadius: 9 }}>
              <span>
                {LEGEND.map((l) => (
                  <span key={l.key} className="drink-chip" aria-label={`${l.label} ${m.drinks[l.key]}杯`}>
                    <i style={{ background: `var(--gem-${l.key})` }} />{m.drinks[l.key]}
                  </span>
                ))}
              </span>
              <b>計 {m.totalDrinks} 杯</b>
            </div>
            <div className="text-muted" style={{ fontSize: '0.75rem', textAlign: 'right' }}>
              {m.megaCups > 0 && <span>メガ {m.megaCups}杯 ・ </span>}
              ビール換算 約{beerCans(m.pureAlcohol).toFixed(1)}本
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
