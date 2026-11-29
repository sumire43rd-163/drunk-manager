import { useEffect, useState, type ReactNode } from 'react';
import { useApp } from '../context/AppContext';
import { auth } from '../firebase';
import { leaveGroup, updateInviteCode } from '../lib/db';
import { logout } from '../lib/auth';
import { createNewParty, rosterOf, findActiveParty, buildEditPartyState, createBackfillPartyState } from '../lib/party';
import { kingOf, lastFinishedParty, partyHighlight } from '../lib/highlights';
import { cupsShown } from '../lib/station';
import { formatYen, partyName } from '../lib/format';
import { BrandLogo } from '../components/BrandLogo';
import { OnboardingOverlay } from '../components/OnboardingOverlay';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Ticker } from '../components/Ticker';
import { ChartIcon, Crown, DrinkIcon } from '../components/icons';
import { hasSeenOnboarding, markOnboardingSeen } from '../lib/onboarding';
import type { Party } from '../types';

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

function elapsedLabel(startTime: string, now: number): string {
  const min = Math.max(0, Math.floor((now - new Date(startTime).getTime()) / 60000));
  return min < 60 ? `開始から${min}分` : `開始から${Math.floor(min / 60)}時間${min % 60}分`;
}

function liveTickerItems(party: Party, now: number): string[] {
  const members = party.members ?? [];
  const total = members.reduce((s, m) => s + cupsShown(m), 0);
  const king = kingOf(members);
  const place = [party.areaName, party.storeName].filter(Boolean).join('・');
  return [
    place,
    `只今 ${total}杯`,
    king ? `${king.name} ${cupsShown(king)}杯で首位` : '',
    elapsedLabel(party.startTime, now),
  ].filter(Boolean);
}

export function HomeView() {
  const { state, dispatch } = useApp();
  const user = auth.currentUser;

  const [showOnboarding, setShowOnboarding] = useState(() => !hasSeenOnboarding());
  const [editingCode, setEditingCode] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState<'leave' | 'logout' | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // 経過時間の表示を1分ごとに更新する
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  async function handleSaveCode() {
    const group = state.groupInfo;
    if (!group) return;
    setSaving(true);
    try {
      const updated = await updateInviteCode(group.id, codeInput);
      dispatch({ type: 'SET_GROUP', group: { ...group, inviteCode: updated } });
      setEditingCode(false);
      alert(`合言葉を「${updated}」に変更しました。`);
    } catch (e) {
      alert(e instanceof Error ? e.message : '変更に失敗しました。');
    } finally {
      setSaving(false);
    }
  }

  async function handleNewParty() {
    const group = state.groupInfo;
    if (!group) return;
    if (rosterOf(group).length === 0) {
      alert('まずメンバー名簿に仲間を追加してください。');
      dispatch({ type: 'SET_VIEW', view: 'memberManage' });
      return;
    }
    const active = findActiveParty(state.historyData);
    if (active) {
      dispatch({ type: 'SET_PARTY_STATE', party: buildEditPartyState(active) });
      dispatch({ type: 'SET_PARTY_TAB', tab: 'members' });
      dispatch({ type: 'SET_VIEW', view: 'party' });
      return;
    }
    try {
      const newParty = await createNewParty(group.id, rosterOf(group));
      dispatch({ type: 'SET_PARTY_STATE', party: newParty });
      dispatch({ type: 'SET_PARTY_TAB', tab: 'members' });
      dispatch({ type: 'SET_VIEW', view: 'party' });
    } catch {
      alert('宴をはじめられませんでした。ネットワーク接続を確認してください。');
    }
  }

  function handleBackfill() {
    const group = state.groupInfo;
    if (!group) return;
    if (rosterOf(group).length === 0) {
      alert('まずメンバー名簿に仲間を追加してください。');
      dispatch({ type: 'SET_VIEW', view: 'memberManage' });
      return;
    }
    dispatch({ type: 'SET_EDITING_EXISTING', value: true });
    dispatch({ type: 'SET_PARTY_STATE', party: createBackfillPartyState(rosterOf(group)) });
    dispatch({ type: 'SET_PARTY_TAB', tab: 'members' });
    dispatch({ type: 'SET_VIEW', view: 'party' });
  }

  async function handleLeaveGroup() {
    const user = auth.currentUser;
    const group = state.groupInfo;
    if (!user || !group) return;
    if (!user.email) {
      alert('メールアドレスが取得できませんでした。再ログインしてください。');
      return;
    }
    setBusy(true);
    try {
      await leaveGroup(group.id, user.uid, user.email);
      dispatch({ type: 'SET_GROUP', group: null });
      dispatch({ type: 'SET_HISTORY', parties: [] });
      dispatch({ type: 'SET_VIEW', view: 'groupSetup' });
    } catch {
      alert('クラブを抜けられませんでした。');
    } finally {
      setBusy(false);
      setDialog(null);
    }
  }

  async function handleLogout() {
    setDialog(null);
    await logout();
  }

  function handleCloseOnboarding() {
    markOnboardingSeen();
    setShowOnboarding(false);
  }

  const activeParty = findActiveParty(state.historyData);
  const last = lastFinishedParty(state.historyData);
  const lastHL = last ? partyHighlight(last) : null;
  const lastDate = last ? new Date(last.startTime) : null;

  return (
    <div className="view" id="view-home" style={{ gap: '0.9rem' }}>
      {showOnboarding && <OnboardingOverlay onClose={handleCloseOnboarding} />}
      <div style={{ position: 'relative', margin: '0.5rem 0 0.5rem' }}>
        <div className="rays" aria-hidden style={{ top: '45%' }} />
        <BrandLogo size="lg" lantern subtitle="のみかい マネージャー" />
      </div>

      {activeParty && (
        <>
          <div className="text-center"><span className="sticker"><span className="sticker-dot" />宴が開催中！</span></div>
          <Ticker items={liveTickerItems(activeParty, now)} />
        </>
      )}
      <button onClick={handleNewParty} className="btn-3d">
        <span>
          <span className="btn-3d-title">{activeParty ? '宴に合流する' : '宴をはじめる'}</span>
          <span className="btn-3d-sub">
            {activeParty ? 'みんなが盛り上げ中の記録へ、そのまま参加' : 'いつものメンバーで、今夜の記録を開く'}
          </span>
        </span>
        <span className="btn-3d-ic"><DrinkIcon type="beer" size={46} color="#3A0020" strokeWidth={1.9} /></span>
      </button>
      <button onClick={handleBackfill} className="btn btn-sm" style={{ alignSelf: 'center', marginTop: '-0.3rem' }}>
        記録し忘れた夜を、後から記す
      </button>

      <div className="sec-divider" style={{ marginBottom: 0 }}><span>振り返る</span><div className="sec-line" /></div>
      {lastHL && lastDate && !activeParty && (
        <section className="glass" style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <span className="flex justify-between items-center" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            <b className="disp" style={{ color: 'var(--accent-bright)', fontSize: '0.9rem' }}>前回の戦績</b>
            {lastDate.getMonth() + 1}月{lastDate.getDate()}日（{WEEKDAYS[lastDate.getDay()]}）{partyName(lastHL.party)}
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, textAlign: 'center' }}>
            <LastStat label="総杯数"><span className="chrome num" style={{ fontSize: '1.6rem', lineHeight: 1.1 }}>{lastHL.totalCups}</span></LastStat>
            <LastStat label="今夜の王">
              <span className="disp" style={{ fontSize: '1rem', lineHeight: 1.8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                {lastHL.king ? <><Crown size={16} />{lastHL.king.name}</> : '―'}
              </span>
            </LastStat>
            <LastStat label="ひとりあたり">
              <span className="chrome num" style={{ fontSize: '1.05rem', lineHeight: 1.8 }}>{lastHL.perPerson !== null ? formatYen(lastHL.perPerson) : '―'}</span>
            </LastStat>
          </div>
        </section>
      )}
      <button
        onClick={() => { dispatch({ type: 'SET_STATS_DATE', date: new Date() }); dispatch({ type: 'SET_VIEW', view: 'stats' }); }}
        className="btn-3d btn-3d-dark"
      >
        <span>
          <span className="btn-3d-title">栄光の記録を見る</span>
          <span className="btn-3d-sub">これまで {state.historyData.length} 夜の宴</span>
        </span>
        <span className="btn-3d-ic"><ChartIcon size={34} color="#FFD54A" /></span>
      </button>

      <div className="sec-divider" style={{ marginBottom: 0 }}><span>この席のあなた</span><div className="sec-line" /></div>
      <div className="glass" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.6rem 0.6rem 0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10, overflow: 'hidden', background: 'var(--accent-gradient)',
            display: 'grid', placeItems: 'center', fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--on-gold)',
          }}>
            {user?.photoURL
              ? <img src={user.photoURL} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : (user?.displayName ?? '?').charAt(0)}
          </div>
          <span className="text-muted" style={{ fontSize: '0.85rem', fontWeight: 700 }}>{user?.displayName ?? ''}</span>
        </div>
        <button onClick={() => setDialog('logout')} className="btn btn-sm btn-ghost" style={{ fontFamily: 'var(--font-family)' }}>
          ログアウト
        </button>
      </div>

      {state.groupInfo?.inviteCode && (
        <div style={{ border: '2px dashed rgba(255,213,74,0.55)', borderRadius: 16, padding: '14px 16px', background: 'rgba(255,213,74,0.05)', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <label htmlFor="invite-code" style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.16em' }}>招待状の合言葉</label>
          {editingCode ? (
            <div className="flex" style={{ gap: '0.4rem', alignItems: 'center' }}>
              <input
                id="invite-code"
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                className="input-field num"
                style={{ flex: 1, minWidth: 0, letterSpacing: '0.2rem', textTransform: 'uppercase', color: 'var(--accent-bright)' }}
                maxLength={16}
                autoFocus
              />
              <button onClick={handleSaveCode} disabled={saving} className="btn btn-sm btn-primary">{saving ? '保存中…' : '保存'}</button>
              <button onClick={() => setEditingCode(false)} disabled={saving} className="btn btn-sm btn-ghost">取消</button>
            </div>
          ) : (
            <div className="flex justify-between items-center">
              <span className="chrome num" style={{ letterSpacing: '0.2em', fontSize: '1.4rem' }}>{state.groupInfo.inviteCode}</span>
              <button onClick={() => { setCodeInput(state.groupInfo!.inviteCode); setEditingCode(true); }} className="btn btn-sm btn-ghost" style={{ color: 'var(--accent-bright)' }}>
                変更
              </button>
            </div>
          )}
          <button onClick={() => dispatch({ type: 'SET_VIEW', view: 'memberManage' })} className="btn w-full">メンバー名簿を編集</button>
          <button onClick={() => dispatch({ type: 'SET_VIEW', view: 'groupSetup' })} className="btn w-full">別のクラブへ切り替える・作る</button>
          <button onClick={() => setDialog('leave')} className="btn btn-danger-line w-full">このクラブを抜ける</button>
        </div>
      )}

      {dialog === 'leave' && (
        <ConfirmDialog
          danger
          title="このクラブを抜けますか？"
          body={
            <p className="text-muted" style={{ fontSize: '0.85rem', lineHeight: 1.7 }}>
              これまでの記録はクラブに残ります。<br />
              合言葉 <b className="num" style={{ color: 'var(--accent-bright)', letterSpacing: 2 }}>{state.groupInfo?.inviteCode}</b> があれば、いつでも戻れます。
            </p>
          }
          confirmLabel="クラブを抜ける"
          busy={busy}
          onConfirm={handleLeaveGroup}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'logout' && (
        <ConfirmDialog
          title="ログアウトしますか？"
          body={<p className="text-muted" style={{ fontSize: '0.85rem' }}>また Google で入場すれば、すぐ戻れます。</p>}
          confirmLabel="ログアウト"
          onConfirm={handleLogout}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function LastStat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, borderRadius: 10, padding: '8px 4px', background: 'rgba(255,213,74,0.08)' }}>
      <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>{label}</span>
      {children}
    </div>
  );
}
