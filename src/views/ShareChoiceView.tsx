import { useApp } from '../context/AppContext';
import { buildEditPartyState, createNewParty, rosterOf } from '../lib/party';
import { formatYen, partyName } from '../lib/format';

export function ShareChoiceView() {
  const { state, dispatch } = useApp();
  const { historyData, sharedText } = state;
  const recentParties = [...historyData].sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()).slice(0, 5);

  async function handleShareNew() {
    const group = state.groupInfo;
    if (!group) return;
    try {
      const newParty = await createNewParty(group.id, rosterOf(group), sharedText);
      dispatch({ type: 'SET_PARTY_STATE', party: newParty });
      dispatch({ type: 'SET_PARTY_TAB', tab: 'summary' });
      dispatch({ type: 'SET_VIEW', view: 'party' });
    } catch {
      alert('宴をはじめられませんでした。');
    }
  }

  function handleAttach(partyId: string) {
    const party = historyData.find((p) => p._docId === partyId);
    if (!party) return;
    const partyState = buildEditPartyState(party);
    dispatch({ type: 'SET_PARTY_STATE', party: { ...partyState, summary: { ...partyState.summary, rawText: sharedText } } });
    dispatch({ type: 'SET_PARTY_TAB', tab: 'summary' });
    dispatch({ type: 'SET_VIEW', view: 'party' });
  }

  return (
    <div className="view" style={{ gap: '0.8rem' }}>
      <div className="text-center" style={{ marginTop: '0.75rem' }}>
        <h2 className="disp chrome chrome-shadow" style={{ fontSize: '1.55rem' }}>会話ログが届きました</h2>
        <p className="text-muted" style={{ fontSize: '0.82rem' }}>どの宴の記録に貼り付けますか？</p>
      </div>
      <div className="glass text-muted" style={{ padding: '12px 14px', fontSize: '0.82rem', lineHeight: 1.6, maxHeight: 100, overflowY: 'auto' }}>
        {sharedText}
      </div>
      <button onClick={handleShareNew} className="btn-3d" style={{ justifyContent: 'center', minHeight: 60, padding: '0.9rem' }}>
        <span className="btn-3d-title" style={{ fontSize: '1.25rem' }}>この会話で宴をはじめる</span>
      </button>
      <h3 className="disp text-center" style={{ marginTop: '0.75rem', fontSize: '0.95rem', color: 'var(--accent-bright)' }}>最近の宴に貼り付ける</h3>
      <div className="flex flex-col gap-2">
        {recentParties.length === 0 && (
          <p className="text-center text-muted" style={{ fontSize: '0.88rem', lineHeight: 1.7, padding: '1rem 0' }}>
            まだ宴の記録がありません。<br />上のボタンから最初の宴をはじめよう。
          </p>
        )}
        {recentParties.map((p) => {
          const date = new Date(p.startTime).toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' });
          return (
            <button
              key={p._docId}
              onClick={() => handleAttach(p._docId)}
              className="glass"
              style={{ textAlign: 'left', padding: '12px 16px', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 2 }}
            >
              <span className="disp" style={{ fontSize: '1rem' }}>{date} {partyName(p)}</span>
              <span className="num" style={{ fontSize: '0.82rem', color: 'var(--accent-bright)' }}>{formatYen(p.totalAmount || 0)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
