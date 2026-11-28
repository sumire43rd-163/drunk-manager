import { useApp } from '../../context/AppContext';
import { DayStats } from './DayStats';
import { MonthStats } from './MonthStats';
import { YearStats } from './YearStats';
import { AllStats } from './AllStats';
import { SearchStats } from './SearchStats';
import { buildEditPartyState } from '../../lib/party';
import { deleteParty } from '../../lib/db';
import type { Party } from '../../types';
import { useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { formatYen, partyName } from '../../lib/format';

const STAT_TABS = [
  { id: 'day' as const, label: '日別' },
  { id: 'month' as const, label: '月別' },
  { id: 'year' as const, label: '年別' },
  { id: 'all' as const, label: '全期間' },
  { id: 'search' as const, label: '検索' },
];

export function StatsView() {
  const { state, dispatch } = useApp();
  const { historyData, activeStatsTab, statsDate } = state;

  function handleEditParty(party: Party) {
    const partyState = buildEditPartyState(party);
    dispatch({ type: 'SET_EDITING_EXISTING', value: true });
    dispatch({ type: 'SET_PARTY_STATE', party: partyState });
    dispatch({ type: 'SET_PARTY_TAB', tab: 'summary' });
    dispatch({ type: 'SET_VIEW', view: 'party' });
  }

  const [deleting, setDeleting] = useState<Party | null>(null);
  const [busy, setBusy] = useState(false);

  function handleDeleteParty(party: Party) {
    setDeleting(party);
  }

  async function confirmDelete() {
    const groupId = state.groupInfo?.id;
    if (!groupId || !deleting) return;
    setBusy(true);
    try {
      await deleteParty(groupId, deleting._docId);
    } catch {
      alert('記録を消せませんでした。ネットワーク接続を確認してください。');
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  const deletingDate = deleting ? new Date(deleting.startTime) : null;

  return (
    <div className="view">
      <div className="page-head" style={{ gridTemplateColumns: '80px 1fr 80px' }}>
        <button onClick={() => dispatch({ type: 'SET_VIEW', view: 'home' })} className="btn btn-sm">＜ 戻る</button>
        <h2 className="page-title chrome chrome-shadow">栄光の記録</h2>
        <span />
      </div>

      <div className="party-tabs" role="tablist" aria-label="集計の切り替え">
        {STAT_TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeStatsTab === tab.id}
            onClick={() => dispatch({ type: 'SET_STATS_TAB', tab: tab.id })}
            className={activeStatsTab === tab.id ? 'on' : undefined}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeStatsTab === 'day' && <DayStats historyData={historyData} statsDate={statsDate} onEditParty={handleEditParty} onDeleteParty={handleDeleteParty} />}
      {activeStatsTab === 'month' && <MonthStats historyData={historyData} statsDate={statsDate} onEditParty={handleEditParty} onDeleteParty={handleDeleteParty} />}
      {activeStatsTab === 'year' && <YearStats historyData={historyData} statsDate={statsDate} />}
      {activeStatsTab === 'all' && <AllStats historyData={historyData} />}
      {activeStatsTab === 'search' && <SearchStats historyData={historyData} />}

      {deleting && deletingDate && (
        <ConfirmDialog
          danger
          title="この宴の記録を消しますか？"
          body={
            <>
              <div className="glass flex justify-between items-center" style={{ width: '100%', padding: '10px 14px' }}>
                <span className="disp" style={{ fontSize: '0.95rem' }}>{deletingDate.getMonth() + 1}月{deletingDate.getDate()}日 {partyName(deleting)}</span>
                <span className="num" style={{ color: 'var(--accent-bright)' }}>{formatYen(deleting.totalAmount || 0)}</span>
              </div>
              <p className="text-muted" style={{ fontSize: '0.82rem', lineHeight: 1.7 }}>杯数・お会計・名場面がまとめて消え、元に戻せません。</p>
            </>
          }
          confirmLabel="記録を消す"
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
