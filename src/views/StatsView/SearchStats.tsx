import { useState } from 'react';
import type { Party } from '../../types';
import { searchParties } from '../../lib/search';
import { partyName } from '../../lib/format';
import { useApp } from '../../context/AppContext';

export function SearchStats({ historyData }: { historyData: Party[] }) {
  const [query, setQuery] = useState('');
  const { dispatch } = useApp();
  const hits = searchParties(historyData, query);

  const q = query.trim();

  function openDay(party: Party) {
    dispatch({ type: 'SET_STATS_DATE', date: new Date(party.startTime) });
    dispatch({ type: 'SET_STATS_TAB', tab: 'day' });
  }

  return (
    <div>
      <label className="panel-neon flex items-center mb-3" style={{ gap: 10, height: 52, padding: '0 14px' }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFD54A" strokeWidth="2.4" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4-4" /></svg>
        <input
          style={{ flex: 1, minWidth: 0, border: 'none', background: 'transparent', color: 'var(--text-primary)', fontFamily: 'var(--font-family)', fontSize: '1rem', fontWeight: 700, outline: 'none' }}
          placeholder="あの夜のことばで検索（例：ラーメン）"
          aria-label="キーワードで思い出を検索"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {q !== '' && hits.length > 0 && (
        <p className="text-muted mb-2" style={{ fontSize: '0.75rem' }}>「{q}」が出てきた夜　<b style={{ color: 'var(--accent-bright)' }}>{hits.length}件</b></p>
      )}
      {q !== '' && hits.length === 0 && (
        <div className="text-center" style={{ padding: '2rem 0' }}>
          <p className="disp" style={{ fontSize: '1.05rem', color: 'var(--accent-bright)', lineHeight: 1.6 }}>「{q}」が出てきた夜は<br />まだありません</p>
          <p className="text-muted" style={{ fontSize: '0.75rem', marginTop: 4 }}>店名・エリア・ハイライトから探しています</p>
        </div>
      )}
      <div className="flex flex-col gap-2">
        {hits.map(({ party, snippet }) => {
          const date = new Date(party.startTime).toLocaleDateString('ja-JP', {
            year: 'numeric', month: 'short', day: 'numeric',
          });
          return (
            <button
              key={party._docId}
              onClick={() => openDay(party)}
              className="glass"
              style={{ textAlign: 'left', padding: '12px 14px', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 6 }}
            >
              <span className="disp" style={{ fontSize: '0.95rem' }}>{date} {partyName(party)}</span>
              <span className="text-muted" style={{ fontSize: '0.8rem', lineHeight: 1.6 }}><Highlight text={snippet} query={q} /></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// 一致した語だけ金色で光らせる（大文字小文字は無視）
function Highlight({ text, query }: { text: string; query: string }) {
  const i = text.toLowerCase().indexOf(query.toLowerCase());
  if (!query || i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark style={{ background: 'transparent', color: 'var(--accent-bright)', fontWeight: 900, textShadow: '0 0 8px rgba(255,213,74,0.8)' }}>{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  );
}
