import { useMemo, useState } from 'react';
import type { Party } from '../types';
import { useApp } from '../context/AppContext';
import { TITLES, buildKartes, computeMetrics, peopleOf, rankBy, titlesOf } from '../lib/titles';
import type { TitleId } from '../lib/titles';
import { FIXED_MEMBERS } from '../constants';
import { KarteModal } from './KarteModal';
import { badgesOf } from '../lib/badges';

interface Props {
  parties: Party[];
  /** 「今月」「2026年」など。見出しとカルテの表題に使う */
  periodLabel: string;
}

// 期間の番付（7称号）とカルテ（トレカ）。期間の絞り込みは呼び出し側の画面が持つ
export function Honors({ parties, periodLabel }: Props) {
  const { state } = useApp();
  const [openTitle, setOpenTitle] = useState<TitleId | null>(null);
  const [openKarte, setOpenKarte] = useState<string | null>(null);

  const { metrics, titles, kartes } = useMemo(() => {
    const metrics = computeMetrics(parties, peopleOf(state.groupInfo?.members ?? [...FIXED_MEMBERS], parties));
    return { metrics, titles: titlesOf(metrics), kartes: buildKartes(metrics) };
  }, [parties, state.groupInfo]);

  // 実績は期間に関係なく生涯で数える
  const badges = useMemo(
    () => badgesOf(state.historyData, peopleOf(state.groupInfo?.members ?? [...FIXED_MEMBERS], state.historyData)),
    [state.historyData, state.groupInfo],
  );

  if (metrics.length === 0) return null;
  const karte = kartes.find((k) => k.metrics.id === openKarte);

  return (
    <>
      <section className="panel-gold mb-4" style={{ padding: '14px 14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h3 className="text-center disp chrome chrome-shadow" style={{ fontSize: '1.15rem' }}>{periodLabel}の称号</h3>
        <div className="title-grid">
          {titles.map((t) => {
            const def = TITLES[t.id];
            return (
              <button key={t.id} type="button" className={`title-tile${t.winners.length === 0 ? ' empty' : ''}`} onClick={() => setOpenTitle(t.id)}>
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-color)', fontWeight: 700 }}>{t.name}</span>
                <span className="disp" style={{ fontSize: '1rem' }}>
                  {t.winners.length === 0 ? (t.id === 'speed' ? '記録待ち' : '該当なし') : t.winners.map((w) => w.name).join('・')}
                </span>
                {t.winners[0] && <span className="text-muted" style={{ fontSize: '0.72rem' }}>{def.format(t.winners[0].value)}</span>}
              </button>
            );
          })}
        </div>

        <h3 className="text-center disp chrome chrome-shadow" style={{ fontSize: '1.15rem', marginTop: 8 }}>カルテ</h3>
        <div className="deck">
          {kartes.map((k) => (
            <button key={k.metrics.id} type="button" className={`mini-card r-${k.rarity}`} onClick={() => setOpenKarte(k.metrics.id)} aria-label={`${k.metrics.name}のカルテを開く`}>
              <span className="num chrome" style={{ fontSize: '0.9rem' }}>{k.rarity}</span>
              <span className="disp" style={{ fontSize: '1rem' }}>{k.metrics.name}</span>
              <span className="text-muted" style={{ fontSize: '0.62rem', textAlign: 'center', lineHeight: 1.3 }}>{k.typeName}</span>
            </button>
          ))}
        </div>
      </section>

      {openTitle && (
        <div className="dialog-backdrop" onClick={() => setOpenTitle(null)}>
          <section
            className="panel-gold"
            role="dialog"
            aria-modal="true"
            aria-label={TITLES[openTitle].name}
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 400, width: '100%', maxHeight: '85vh', overflowY: 'auto', padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <div className="flex justify-between items-center">
              <span className="disp chrome chrome-shadow" style={{ fontSize: '1.5rem' }}>{TITLES[openTitle].name}</span>
              <button onClick={() => setOpenTitle(null)} className="btn btn-sm">閉じる</button>
            </div>
            <p style={{ fontSize: '0.9rem' }}>{TITLES[openTitle].desc}</p>
            <p className="text-muted" style={{ fontSize: '0.78rem' }}>{TITLES[openTitle].formula}</p>
            <ol className="flex flex-col" style={{ listStyle: 'none', borderTop: '1px dashed rgba(255,213,74,0.4)', paddingTop: 6 }}>
              {rankBy(metrics, openTitle).map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => { setOpenTitle(null); setOpenKarte(r.id); }}
                    style={{ width: '100%', minHeight: 44, display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', color: 'inherit', font: 'inherit', borderBottom: '1px solid rgba(255,213,74,0.15)' }}
                  >
                    <span className={`medal medal-${r.rank <= 3 ? r.rank : 0}`}>{r.rank}</span>
                    <span className="disp" style={{ flex: 1, textAlign: 'left' }}>{r.name}</span>
                    <span className="num">{TITLES[openTitle].format(r.value)}</span>
                  </button>
                </li>
              ))}
            </ol>
            {rankBy(metrics, openTitle).length === 0 && (
              <p className="text-muted text-center" style={{ fontSize: '0.8rem' }}>この期間はまだ記録がありません</p>
            )}
          </section>
        </div>
      )}

      {karte && <KarteModal karte={karte} all={metrics} badges={badges[karte.metrics.id] ?? {}} periodLabel={periodLabel} onClose={() => setOpenKarte(null)} />}
    </>
  );
}
