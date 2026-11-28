import { useRef, useState } from 'react';
import type { Member, PartyState } from '../../types';
import { DRINK_TYPES } from '../../constants';
import { emptyDrinks, zeroMember } from '../../lib/party';
import { megaTotal } from '../../lib/alcohol';
import { updateMemberDrinks } from '../../lib/db';
import { useRoster } from '../../hooks/useRoster';
import { useApp } from '../../context/AppContext';
import { rankByCups, kingOf } from '../../lib/highlights';
import { Crown } from '../../components/icons';

interface Props {
  partyState: PartyState;
  onUpdate: (updated: PartyState) => void;
}

export function MembersTab({ partyState, onUpdate }: Props) {
  const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [megaMode, setMegaMode] = useState(false);
  const { state } = useApp();
  const groupId = state.groupInfo?.id ?? null;
  const { addMember } = useRoster();
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');

  async function handleAddMember() {
    const name = newName.trim();
    if (!name) return;
    setNewName('');
    setAdding(false);
    const added = await addMember(name, partyState.id);
    if (added) onUpdate({ ...partyState, members: [...partyState.members, zeroMember(added)] });
  }

  function updateDrink(mId: string, type: string, delta: 1 | -1, target: 'regular' | 'mega') {
    let changed: Member | undefined;
    const members = partyState.members.map((m): Member => {
      if (m.id !== mId) return m;
      if (target === 'mega') {
        const current = m.megaDrinks ?? emptyDrinks();
        const count = Math.max(0, (current[type as keyof Member['drinks']] || 0) + delta);
        changed = { ...m, megaDrinks: { ...current, [type]: count } };
        return changed;
      }
      const count = Math.max(0, (m.drinks[type as keyof Member['drinks']] || 0) + delta);
      const prev = m.drinks[type as keyof Member['drinks']] || 0;
      const diff = count - prev;
      changed = { ...m, drinks: { ...m.drinks, [type]: count }, totalDrinks: m.totalDrinks + diff };
      return changed;
    });
    const updated = { ...partyState, members };
    onUpdate(updated);
    if (groupId && partyState.id && changed) updateMemberDrinks(groupId, partyState.id, changed).catch(console.error);
  }

  function handlePressStart(mId: string, type: string) {
    const target = megaMode ? 'mega' : 'regular'; // 押し始め時点のモードで確定（長押し中のトグル切替に影響されない）
    pressTimerRef.current = setTimeout(() => {
      updateDrink(mId, type, -1, target);
      if (navigator.vibrate) navigator.vibrate(50);
      pressTimerRef.current = null;
    }, 500);
  }

  function handlePressEnd(mId: string, type: string) {
    if (pressTimerRef.current !== null) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
      updateDrink(mId, type, 1, megaMode ? 'mega' : 'regular');
    }
  }

  function handlePressCancel() {
    if (pressTimerRef.current !== null) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  }

  const ranks = rankByCups(partyState.members);
  const king = kingOf(partyState.members);

  return (
    <div style={{ paddingBottom: '1rem' }}>
      <div className="flex justify-between items-center mb-3">
        <p className="text-muted" style={{ fontSize: '0.78rem', margin: 0 }}>ポンで＋1 ・ 長押しで−1</p>
        <button onClick={() => setMegaMode((v) => !v)} className={`mega-toggle${megaMode ? ' on' : ''}`} aria-pressed={megaMode}>
          MEGA FEVER {megaMode ? 'ON' : 'OFF'}
        </button>
      </div>
      {megaMode && (
        <p className="mb-3" style={{ borderRadius: 10, padding: '8px 12px', background: 'rgba(255,61,166,0.15)', boxShadow: 'inset 0 0 0 1px rgba(255,61,166,0.5)', fontSize: '0.75rem', fontWeight: 700, color: '#ffd6ea' }}>
          FEVER中：ここで数える杯は全部メガジョッキとして記録されます
        </p>
      )}
      <div className="flex flex-col gap-3">
        {partyState.members.map((member) => {
          const rank = ranks[member.id];
          return (
            <div key={member.id} className={`seat${megaMode ? ' mega' : ''}`}>
              <div className="seat-head">
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className={`medal medal-${rank !== null && rank <= 3 ? rank : 0}`} aria-label={rank !== null ? `${rank}位` : '順位なし'}>{rank ?? '–'}</span>
                  <span className="disp" style={{ fontSize: '1.1rem' }}>{member.name}</span>
                  {king?.id === member.id && <Crown size={22} label="今夜の王" className="crown-mark" />}
                </span>
                <span className="num" style={{ fontSize: '0.95rem', color: 'var(--accent-bright)' }}>
                  計 {member.totalDrinks} 杯{megaTotal(member) > 0 ? ` / メガ ${megaTotal(member)}` : ''}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 7 }}>
                {DRINK_TYPES.map((drink) => {
                  const count = megaMode ? (member.megaDrinks?.[drink.id] || 0) : (member.drinks[drink.id] || 0);
                  const cls = ['drink-btn', `gem-${drink.id}`, megaMode ? 'mega' : '', count > 0 ? '' : 'off'].filter(Boolean).join(' ');
                  return (
                    <button
                      key={drink.id}
                      className={cls}
                      aria-label={`${member.name} ${megaMode ? 'メガ ' : ''}${drink.name} ${count}杯`}
                      style={drink.id === 'beer' && !megaMode && count > 0 ? { color: 'var(--on-gold)' } : undefined}
                      onMouseDown={() => handlePressStart(member.id, drink.id)}
                      onMouseUp={() => handlePressEnd(member.id, drink.id)}
                      onMouseLeave={handlePressCancel}
                      onTouchStart={(e) => { e.preventDefault(); handlePressStart(member.id, drink.id); }}
                      onTouchEnd={(e) => { e.preventDefault(); handlePressEnd(member.id, drink.id); }}
                      onTouchMove={handlePressCancel}
                    >
                      <span className="dl">{drink.name}</span>
                      <span className="dc">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4">
        {adding ? (
          <div className="flex" style={{ gap: '0.4rem' }}>
            <input
              className="input-field"
              style={{ flex: 1, minWidth: 0 }}
              placeholder="飛び入りメンバーの名前"
              aria-label="飛び入りメンバーの名前"
              value={newName}
              autoFocus
              maxLength={20}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAddMember(); }}
            />
            <button onClick={handleAddMember} className="btn btn-pink btn-sm">追加</button>
            <button onClick={() => { setAdding(false); setNewName(''); }} className="btn btn-sm btn-ghost">取消</button>
          </div>
        ) : (
          <button onClick={() => setAdding(true)} className="btn btn-dashed w-full" style={{ minHeight: 48 }}>
            ＋飛び入りメンバーを追加
          </button>
        )}
      </div>
    </div>
  );
}
