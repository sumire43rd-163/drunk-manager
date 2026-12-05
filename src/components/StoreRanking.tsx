import { useMemo, useState } from 'react';
import type { Party } from '../types';
import { formatYen } from '../lib/format';
import { rankStores, storeStats } from '../lib/stores';
import type { StoreBoard, StoreStat } from '../lib/stores';

const BOARDS: { id: StoreBoard; label: string; value: (s: StoreStat) => string }[] = [
  { id: 'frequent', label: '通った店', value: (s) => `${s.visits}回` },
  { id: 'cheap', label: '1杯が安い店', value: (s) => formatYen(Math.round(s.yenPerCup!)) },
  { id: 'drunk', label: '飲めた店', value: (s) => `1回 ${(Math.round(s.perVisit * 10) / 10).toFixed(1)}杯` },
];

// 期間の絞り込みは呼び出し側。店名の入っていない回は数えない
export function StoreRanking({ parties, periodLabel }: { parties: Party[]; periodLabel: string }) {
  const [board, setBoard] = useState<StoreBoard>('frequent');
  const stats = useMemo(() => storeStats(parties), [parties]);
  if (stats.length === 0) return null;
  const def = BOARDS.find((b) => b.id === board)!;
  const rows = rankStores(stats, board).slice(0, 5);

  return (
    <section className="panel-gold mb-4" style={{ padding: '14px 14px 12px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h3 className="text-center disp chrome chrome-shadow" style={{ fontSize: '1.15rem' }}>{periodLabel}の名店番付</h3>
      <div className="seg store-seg" role="group" aria-label="番付の切り替え">
        {BOARDS.map((b) => (
          <button key={b.id} type="button" aria-pressed={board === b.id} className={board === b.id ? 'r-norm' : undefined} onClick={() => setBoard(b.id)}>
            {b.label}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="text-muted text-center" style={{ fontSize: '0.8rem', padding: '8px 0' }}>お会計が入った回がまだありません</p>
      ) : (
        <ol className="flex flex-col" style={{ listStyle: 'none' }}>
          {rows.map((s, i) => (
            <li key={s.key} style={{ minHeight: 48, display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid rgba(255,213,74,0.15)' }}>
              <span className={`medal medal-${i < 3 ? i + 1 : 0}`}>{i + 1}</span>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <span className="disp" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.storeName}</span>
                {s.areaName && <span className="text-muted" style={{ fontSize: '0.7rem' }}>{s.areaName}</span>}
              </span>
              <span className="num" style={{ whiteSpace: 'nowrap' }}>{def.value(s)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
