import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { DrinkType, Member, PartyState } from '../../types';
import { DRINK_TYPES } from '../../constants';
import { applyDrink, cupsShown, defaultDrinkType } from '../../lib/station';
import { megaTotal } from '../../lib/alcohol';
import { updateMemberDrinks } from '../../lib/db';
import { useApp } from '../../context/AppContext';

interface Props {
  partyState: PartyState;
  onUpdate: (updated: PartyState) => void;
  onExit: () => void;
}

interface LastAction { memberId: string; name: string; type: DrinkType; mega: boolean; key: number }
interface Burst { memberId: string; mega: boolean; key: number }

const DOUBLE_TAP_GUARD_MS = 1000; // 腕が当たった・2度押しの誤カウント対策
const UNDO_VISIBLE_MS = 5000;
const EXIT_HOLD_MS = 1200;
const PARTICLES = ['✨', '💰', '⭐', '🍺', '✨', '👑', '💫', '⭐', '✨', '💰', '🎉', '⭐', '✨', '💫'];

const drinkOf = (id: DrinkType) => DRINK_TYPES.find((d) => d.id === id)!;

export function StationView({ partyState, onUpdate, onExit }: Props) {
  const { state } = useApp();
  const groupId = state.groupInfo?.id ?? null;
  const [chosen, setChosen] = useState<Record<string, DrinkType>>({});
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [last, setLast] = useState<LastAction | null>(null);
  const [burst, setBurst] = useState<Burst | null>(null);
  const [megaFlash, setMegaFlash] = useState<number | null>(null);
  const [holding, setHolding] = useState(false);
  const lastTapRef = useRef<Record<string, number>>({});
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useWakeLock();

  useEffect(() => {
    if (!last) return;
    const t = setTimeout(() => setLast(null), UNDO_VISIBLE_MS);
    return () => clearTimeout(t);
  }, [last]);

  useEffect(() => {
    if (megaFlash === null) return;
    const t = setTimeout(() => setMegaFlash(null), 1400);
    return () => clearTimeout(t);
  }, [megaFlash]);

  const typeFor = (m: Member) => chosen[m.id] ?? defaultDrinkType(m);

  function commit(memberId: string, type: DrinkType, mega: boolean, delta: 1 | -1) {
    let changed: Member | undefined;
    const members = partyState.members.map((m) => {
      if (m.id !== memberId) return m;
      changed = applyDrink(m, type, mega, delta);
      return changed;
    });
    onUpdate({ ...partyState, members });
    if (groupId && partyState.id && changed) updateMemberDrinks(groupId, partyState.id, changed).catch(console.error);
  }

  function handleAdd(m: Member, mega: boolean) {
    const tapKey = `${m.id}:${mega}`;
    const now = Date.now();
    if (now - (lastTapRef.current[tapKey] ?? 0) < DOUBLE_TAP_GUARD_MS) return;
    lastTapRef.current[tapKey] = now;

    const type = typeFor(m);
    // 種類を明示的に選んでいない人も、押した時点の種類で固定する（杯数が増えて既定が変わっても勝手に切り替わらない）
    setChosen((c) => ({ ...c, [m.id]: type }));
    commit(m.id, type, mega, 1);
    setLast({ memberId: m.id, name: m.name, type, mega, key: now });
    setBurst({ memberId: m.id, mega, key: now });
    if (mega) {
      setMegaFlash(now);
      shake(gridRef.current);
    }
    navigator.vibrate?.(mega ? [40, 30, 40, 30, 160] : 35);
  }

  function handleUndo() {
    if (!last) return;
    commit(last.memberId, last.type, last.mega, -1);
    setLast(null);
    navigator.vibrate?.(20);
  }

  function startExitHold() {
    setHolding(true);
    exitTimerRef.current = setTimeout(() => {
      exitTimerRef.current = null;
      setHolding(false);
      onExit();
    }, EXIT_HOLD_MS);
  }

  function cancelExitHold() {
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    exitTimerRef.current = null;
    setHolding(false);
  }

  const total = partyState.members.reduce((sum, m) => sum + cupsShown(m), 0);
  const pickerMember = partyState.members.find((m) => m.id === pickerFor);

  // 親(.view)の transform・overflow の影響を受けないよう body 直下に描く
  return createPortal(
    <div className="station">
      <header className="st-head">
        <span className="sticker"><span className="sticker-dot" />据え置き中</span>
        <span className="st-total">合計 <b>{total}</b> 杯</span>
        <button
          className={`st-exit${holding ? ' holding' : ''}`}
          style={{ '--hold': `${EXIT_HOLD_MS}ms` } as CSSProperties}
          onPointerDown={startExitHold}
          onPointerUp={cancelExitHold}
          onPointerLeave={cancelExitHold}
          onPointerCancel={cancelExitHold}
          onContextMenu={(e) => e.preventDefault()}
        >
          <span>長押しで終了</span>
        </button>
      </header>

      <div className="st-grid" ref={gridRef}>
        {partyState.members.map((m) => {
          const drink = drinkOf(typeFor(m));
          const mega = megaTotal(m);
          const isBurst = burst?.memberId === m.id;
          return (
            <div key={m.id} className="st-tile">
              <button className="st-plus" onClick={() => handleAdd(m, false)}>
                <span className="st-name">{m.name}</span>
                <span className="st-count">{cupsShown(m)}<small>杯</small></span>
                <span className="st-mega-count">{mega > 0 ? `うちメガ ${mega}` : ' '}</span>
                {isBurst && <span key={`r${burst.key}`} className={`st-ring${burst.mega ? ' mega' : ''}`} aria-hidden />}
                {isBurst && <span key={`p${burst.key}`} className={`st-pop${burst.mega ? ' mega' : ''}`} aria-hidden>{burst.mega ? 'MEGA!' : '+1'}</span>}
              </button>
              <div className="st-row">
                <button className="st-chip" onClick={() => setPickerFor(m.id)} aria-label={`${m.name}の種類を変える`}>
                  <span className="st-chip-emoji">{drink.emoji}</span>
                  <span className="st-chip-name">{drink.name}</span>▾
                </button>
                <button className="st-mega" onClick={() => handleAdd(m, true)}>
                  MEGA<b>+1</b>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="st-toast-slot">
        {last && (
          <div className="st-toast" key={last.key}>
            <span>
              {last.name} +1 {last.mega && <b className="st-toast-mega">メガ</b>}{drinkOf(last.type).emoji}{drinkOf(last.type).name}
            </span>
            <button className="st-undo" onClick={handleUndo}>取り消す</button>
          </div>
        )}
      </div>

      {megaFlash !== null && (
        <div className="st-flash" key={megaFlash} aria-hidden>
          <div className="st-flash-text">MEGA!!</div>
          {PARTICLES.map((p, i) => (
            <span
              key={i}
              className="st-particle"
              style={{ '--a': `${(360 / PARTICLES.length) * i}deg`, '--d': `${34 + (i % 3) * 9}vmin`, '--delay': `${(i % 4) * 40}ms` } as CSSProperties}
            >
              {p}
            </span>
          ))}
        </div>
      )}

      {pickerMember && (
        <div className="st-sheet-backdrop" onClick={() => setPickerFor(null)}>
          <div className="st-sheet" onClick={(e) => e.stopPropagation()}>
            <p className="st-sheet-title">{pickerMember.name} の次の1杯</p>
            <div className="st-sheet-grid">
              {DRINK_TYPES.map((d) => (
                <button
                  key={d.id}
                  className={`st-sheet-btn${typeFor(pickerMember) === d.id ? ' on' : ''}`}
                  onClick={() => { setChosen((c) => ({ ...c, [pickerMember.id]: d.id })); setPickerFor(null); }}
                >
                  <span>{d.emoji}</span>{d.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

// key で一覧ごと再マウントして揺らすと、iOS Safari で古い一覧が残り画面が複製された。
// DOM は作り直さず、Web Animations API で同じ要素の揺れを毎回最初から再生する。
function shake(el: HTMLElement | null) {
  if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.animate(
    [
      { transform: 'none' },
      { transform: 'translate(-6px, 3px) rotate(-1deg)' },
      { transform: 'translate(6px, -3px) rotate(1deg)' },
      { transform: 'translate(-4px, 2px)' },
      { transform: 'translate(3px, -1px)' },
      { transform: 'none' },
    ],
    { duration: 450, easing: 'ease-in-out' },
  );
}

// 卓上に置きっぱなしにするので画面を消さない。タブ復帰時にOSが解除するため取り直す。
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let disposed = false;
    async function acquire() {
      try {
        const l = await navigator.wakeLock?.request('screen');
        if (!l) return;
        if (disposed) { l.release(); return; }
        lock = l;
      } catch {
        // 非対応・省電力モードでは取れない。画面が消えるだけで記録には影響しない
      }
    }
    function onVisible() { if (document.visibilityState === 'visible') acquire(); }
    acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisible);
      lock?.release();
    };
  }, []);
}
