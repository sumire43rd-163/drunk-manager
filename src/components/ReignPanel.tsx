import { useMemo, useState } from 'react';
import type { Party } from '../types';
import { useApp } from '../context/AppContext';
import { TITLES, peopleOf } from '../lib/titles';
import type { TitleId } from '../lib/titles';
import { monthLabel, reignsOf } from '../lib/reign';
import type { Holder } from '../lib/reign';
import { FIXED_MEMBERS } from '../constants';

const names = (hs: Holder[]) => hs.map((h) => h.name).join('・');
const streak = (hs: Holder[]) => Math.max(...hs.map((h) => h.months));

// 月ごとの称号を並べた「王座の系譜」。連続在位と歴代最長を見せる
export function ReignPanel({ parties }: { parties: Party[] }) {
  const { state } = useApp();
  const [open, setOpen] = useState<TitleId | null>(null);
  const reigns = useMemo(
    () => reignsOf(parties, peopleOf(state.groupInfo?.members ?? [...FIXED_MEMBERS], parties)),
    [parties, state.groupInfo],
  );

  if (reigns.every((r) => r.history.length === 0)) return null;
  const opened = reigns.find((r) => r.id === open);

  return (
    <>
      <section className="panel-gold mb-4" style={{ padding: '14px 14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h3 className="text-center disp chrome chrome-shadow" style={{ fontSize: '1.15rem' }}>王座の系譜</h3>
        <p className="text-muted text-center" style={{ fontSize: '0.72rem', marginTop: -6 }}>月ごとの称号。宴の無い月は在位が途切れない</p>
        <div className="title-grid">
          {reigns.map((r) => (
            <button key={r.id} type="button" className={`title-tile${r.current.length === 0 ? ' empty' : ''}`} onClick={() => setOpen(r.id)}>
              <span style={{ fontSize: '0.75rem', color: 'var(--accent-color)', fontWeight: 700 }}>{r.name}</span>
              <span className="disp" style={{ fontSize: '1rem' }}>{r.current.length === 0 ? '空位' : names(r.current)}</span>
              {r.current.length > 0 && (
                <span className="neon-text" style={{ fontSize: '0.72rem', fontWeight: 700 }}>
                  {streak(r.current) >= 2 ? `${streak(r.current)}か月連続` : '新王者'}
                </span>
              )}
              {r.longest.length > 0 && (
                <span className="text-muted" style={{ fontSize: '0.66rem' }}>最長 {names(r.longest)} {r.longest[0].months}か月</span>
              )}
            </button>
          ))}
        </div>
      </section>

      {opened && (
        <div className="dialog-backdrop" onClick={() => setOpen(null)}>
          <section
            className="panel-gold"
            role="dialog"
            aria-modal="true"
            aria-label={`${opened.name}の歴代`}
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 400, width: '100%', maxHeight: '85vh', overflowY: 'auto', padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <div className="flex justify-between items-center">
              <span className="disp chrome chrome-shadow" style={{ fontSize: '1.4rem' }}>歴代の{opened.name}</span>
              <button onClick={() => setOpen(null)} className="btn btn-sm">閉じる</button>
            </div>
            <p className="text-muted" style={{ fontSize: '0.78rem' }}>{TITLES[opened.id].formula}</p>
            <ol className="flex flex-col" style={{ listStyle: 'none', borderTop: '1px dashed rgba(255,213,74,0.4)', paddingTop: 6 }}>
              {opened.history.map((h) => (
                <li key={h.month} style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid rgba(255,213,74,0.15)' }}>
                  <span className="num text-muted" style={{ fontSize: '0.8rem', width: 84 }}>{monthLabel(h.month)}</span>
                  <span className="disp" style={{ flex: 1 }}>{h.winners.length === 0 ? <span className="text-muted">空位</span> : h.winners.map((w) => w.name).join('・')}</span>
                  {h.winners[0] && <span className="num">{TITLES[opened.id].format(h.winners[0].value)}</span>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </>
  );
}
