import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp } from '../../context/AppContext';
import { saveParty, listenToParty, createParty } from '../../lib/db';
import { mergeMembers, orderByRoster } from '../../lib/party';
import type { PartyState } from '../../types';
import { MembersTab } from './MembersTab';
import { SplitTab, calculateSplit } from './SplitTab';
import { SummaryTab } from './SummaryTab';
import { StationView } from './StationView';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { TableIcon } from '../../components/icons';
import { kingOf } from '../../lib/highlights';
import { cupsShown } from '../../lib/station';
import { formatYen } from '../../lib/format';
import { fromTimeFields, toTimeFields, type TimeFields } from '../../lib/partyTime';

export function PartyView() {
  const { state, dispatch } = useApp();
  const { partyState, activePartyTab, editingExistingParty: isEditing } = state;
  const groupId = state.groupInfo?.id ?? null;
  const listenerRef = useRef<(() => void) | null>(null);
  const partyStateRef = useRef(partyState);
  const [stationOpen, setStationOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ending, setEnding] = useState(false);
  // 後日記録 = 編集モードのまま Firestore にまだ無い（保存時に初めて作成する）回
  const isBackfill = isEditing && !partyState.id;
  const [timeFields, setTimeFields] = useState<TimeFields>(() => toTimeFields(partyState.startTime, partyState.endTime));
  // 触っていない回の日時は保存時に書き換えない（秒の切り捨てや、締め忘れ回の終了時刻を勝手に動かさないため）
  const [timeDirty, setTimeDirty] = useState(false);
  const timeResult = isEditing && (timeDirty || isBackfill) ? fromTimeFields(timeFields) : null;
  const timeError = timeResult && 'error' in timeResult ? timeResult.error : null;
  partyStateRef.current = partyState;

  function updateTimeField(key: keyof TimeFields, value: string) {
    setTimeFields((f) => ({ ...f, [key]: value }));
    setTimeDirty(true);
  }

  // 編集中は購読しない。mergeMembers はサーバーと違うメンバーをサーバー値で差し替えるため、
  // 保存前の手元の修正が他端末の更新で巻き戻ってしまう
  useEffect(() => {
    if (!partyState.id || !groupId || isEditing) return;
    listenerRef.current = listenToParty(groupId, partyState.id, (updated) => {
      const current = partyStateRef.current;
      const { merged, changed } = mergeMembers(current.members, updated.members ?? []);
      if (changed) {
        dispatch({ type: 'SET_PARTY_STATE', party: { ...current, members: merged } });
      }
    });
    return () => { listenerRef.current?.(); };
  }, [partyState.id, groupId, isEditing]);

  function updatePartyState(updated: PartyState) {
    dispatch({ type: 'SET_PARTY_STATE', party: updated });
  }

  async function handleEndParty() {
    const result = calculateSplit(partyState);
    if (!groupId || timeError) return;
    const times = timeResult && !('error' in timeResult) ? timeResult : null;
    setEnding(true);
    try {
      const data = {
        startTime: times?.startTime ?? partyState.startTime ?? new Date().toISOString(),
        endTime: times?.endTime ?? partyState.endTime ?? new Date().toISOString(),
        areaName: partyState.areaName.trim(),
        storeName: partyState.storeName.trim(),
        members: partyState.members,
        totalAmount: partyState.split.totalAmount,
        splitRoles: partyState.split.roles,
        memberAmounts: result.memberAmounts,
        summaryRaw: partyState.summary.rawText,
        summaryText: partyState.summary.result,
      };
      if (partyState.id) {
        await saveParty(groupId, { _docId: partyState.id, id: partyState.id, ...data });
      } else {
        await createParty(groupId, data);
      }
      listenerRef.current?.();
      dispatch({ type: 'SET_EDITING_EXISTING', value: false });
      if (isBackfill) {
        dispatch({ type: 'SET_STATS_DATE', date: new Date(data.startTime) });
        dispatch({ type: 'SET_STATS_TAB', tab: 'day' });
      }
      dispatch({ type: 'SET_VIEW', view: isEditing ? 'stats' : 'home' });
    } catch {
      alert('保存できませんでした。ネットワーク接続を確認してください。');
    } finally {
      setEnding(false);
      setConfirmEnd(false);
    }
  }

  function handleCancel() {
    listenerRef.current?.();
    dispatch({ type: 'SET_EDITING_EXISTING', value: false });
    dispatch({ type: 'SET_VIEW', view: isEditing && !isBackfill ? 'stats' : 'home' });
  }

  // 表示順は名簿(Group.members)順に固定する。partyState.members の順序はデータの出どころで
  // 揺れる（新規=名簿順 / Firestoreマップ読取=id順）ため、表示直前にここで一元的に整列する。
  const orderedParty = { ...partyState, members: orderByRoster(partyState.members, state.groupInfo?.members ?? []) };

  const tabs = [
    { id: 'members' as const, label: '杯数' },
    { id: 'split' as const, label: 'お会計' },
    { id: 'summary' as const, label: '名場面' },
  ];

  const totalCups = partyState.members.reduce((sum, m) => sum + cupsShown(m), 0);
  const king = kingOf(partyState.members);
  const startDate = partyState.startTime ? new Date(partyState.startTime) : null;

  return (
      <div className="view">
        <div className="page-head">
          <button onClick={() => setConfirmEnd(true)} disabled={!!timeError} className="btn btn-sm btn-primary" style={{ padding: '0 8px' }}>
            {isBackfill ? '記録する' : isEditing ? '変更を保存' : '宴を締める'}
          </button>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
            <h2 className="page-title chrome chrome-shadow">{isBackfill ? 'あの夜を記す' : isEditing ? 'あの夜を編集' : '宴の最中'}</h2>
            {isBackfill && <span className="text-muted" style={{ fontSize: '0.7rem' }}>後から記録</span>}
            {isEditing && !isBackfill && startDate && (
              <span className="text-muted" style={{ fontSize: '0.7rem' }}>{startDate.getMonth() + 1}月{startDate.getDate()}日の記録</span>
            )}
            {!isEditing && partyState.id && (
              <span className="sync-badge"><span className="sticker-dot" />LIVE 同期中</span>
            )}
          </div>
          <button onClick={handleCancel} className="btn btn-sm">戻る</button>
        </div>

        <div className="flex mb-3" style={{ gap: '0.5rem' }}>
          <input
            type="text"
            className="input-field"
            style={{ flex: 1, minWidth: 0, padding: '0.55rem 0.4rem', textAlign: 'center', fontSize: '0.9rem', background: 'rgba(18,2,26,0.6)' }}
            placeholder="エリア (例: 新宿)"
            aria-label="エリア"
            value={partyState.areaName}
            onChange={(e) => updatePartyState({ ...partyState, areaName: e.target.value })}
          />
          <input
            type="text"
            className="input-field"
            style={{ flex: 1, minWidth: 0, padding: '0.55rem 0.4rem', textAlign: 'center', fontSize: '0.9rem', background: 'rgba(18,2,26,0.6)' }}
            placeholder="店名を入力"
            aria-label="店名"
            value={partyState.storeName}
            onChange={(e) => updatePartyState({ ...partyState, storeName: e.target.value })}
          />
        </div>

        {isEditing && (
          <div className="glass mb-3" style={{ padding: '0.6rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <div className="flex items-center" style={{ gap: '0.5rem' }}>
              <span className="disp" style={{ fontSize: '0.8rem', color: 'var(--accent-bright)', width: '2.6rem', flex: 'none' }}>日付</span>
              <input
                type="date"
                className="input-field"
                style={{ ...timeInputStyle, flex: 1 }}
                aria-label="日付"
                value={timeFields.date}
                onChange={(e) => updateTimeField('date', e.target.value)}
              />
            </div>
            <div className="flex items-center" style={{ gap: '0.5rem' }}>
              <span className="disp" style={{ fontSize: '0.8rem', color: 'var(--accent-bright)', width: '2.6rem', flex: 'none' }}>時刻</span>
              <input type="time" className="input-field" style={timeInputStyle} aria-label="開始時刻" value={timeFields.start} onChange={(e) => updateTimeField('start', e.target.value)} />
              <span className="text-muted">〜</span>
              <input type="time" className="input-field" style={timeInputStyle} aria-label="終了時刻" value={timeFields.end} onChange={(e) => updateTimeField('end', e.target.value)} />
            </div>
            <span style={{ fontSize: '0.7rem', color: timeError ? 'var(--neon)' : 'var(--text-secondary)' }}>
              {timeError ?? '時刻は開始と終了をセットで。わからなければ両方空のままで大丈夫'}
            </span>
          </div>
        )}

        {!isEditing && (
          <button onClick={() => setStationOpen(true)} className="btn-3d mb-3" style={{ padding: '0.85rem 1.1rem', boxShadow: '0 0 0 2px var(--bg-color), 0 0 0 4px var(--neon), 0 0 22px rgba(255,61,166,0.6)' }}>
            <span>
              <span className="btn-3d-title" style={{ fontSize: '1.25rem' }}>テーブルに置く</span>
              <span className="btn-3d-sub">1台を卓に置いて、みんなでタップ</span>
            </span>
            <span className="btn-3d-ic"><TableIcon size={34} color="#3A0020" /></span>
          </button>
        )}

        <div className="party-tabs" role="tablist">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activePartyTab === tab.id}
              onClick={() => dispatch({ type: 'SET_PARTY_TAB', tab: tab.id })}
              className={activePartyTab === tab.id ? 'on' : undefined}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {activePartyTab === 'members' && <MembersTab partyState={orderedParty} onUpdate={updatePartyState} />}
          {activePartyTab === 'split' && <SplitTab partyState={orderedParty} onUpdate={updatePartyState} />}
          {activePartyTab === 'summary' && <SummaryTab partyState={orderedParty} onUpdate={updatePartyState} />}
        </div>

        {stationOpen && <StationView partyState={orderedParty} onUpdate={updatePartyState} onExit={() => setStationOpen(false)} />}

        {confirmEnd && (
          <ConfirmDialog
            eyebrow={isEditing ? undefined : 'LAST CALL'}
            title={isBackfill ? 'この夜を記録しますか？' : isEditing ? '変更を保存しますか？' : '今夜の宴を締めますか？'}
            body={
              <>
                {!isEditing && <p className="text-muted" style={{ fontSize: '0.8rem', marginTop: '-0.3rem' }}>締めると記録に残り、ホームに戻ります</p>}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, width: '100%' }}>
                  <EndStat label="総杯数"><span className="chrome num" style={{ fontSize: '1.6rem', lineHeight: 1.1 }}>{totalCups}</span></EndStat>
                  <EndStat label="今夜の王"><span className="disp" style={{ fontSize: '1rem', lineHeight: 1.8 }}>{king?.name ?? '―'}</span></EndStat>
                  <EndStat label="お会計"><span className="chrome num" style={{ fontSize: '1rem', lineHeight: 1.8 }}>{partyState.split.totalAmount > 0 ? formatYen(partyState.split.totalAmount) : '―'}</span></EndStat>
                </div>
              </>
            }
            confirmLabel={isBackfill ? '記録に残す' : isEditing ? '変更を保存する' : '締めて記録に残す'}
            cancelLabel={isEditing ? 'やめておく' : 'まだ飲む'}
            busy={ending}
            onConfirm={handleEndParty}
            onCancel={() => setConfirmEnd(false)}
          />
        )}
      </div>
  );
}

const timeInputStyle = {
  minWidth: 0, flex: 1, padding: '0.45rem 0.4rem', textAlign: 'center', fontSize: '0.9rem',
  background: 'rgba(18,2,26,0.6)', colorScheme: 'dark',
} as const;

function EndStat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, borderRadius: 12, padding: '10px 4px', background: 'rgba(18,2,26,0.7)', boxShadow: 'inset 0 0 0 1px rgba(255,213,74,0.4)' }}>
      <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>{label}</span>
      {children}
    </div>
  );
}
