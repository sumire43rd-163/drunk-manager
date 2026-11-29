import type { PartyState, SplitResult } from '../../types';
import { SPLIT_ROLES } from '../../constants';
import { formatYen } from '../../lib/format';
import { cupsShown } from '../../lib/station';

interface Props {
  partyState: PartyState;
  onUpdate: (updated: PartyState) => void;
}

export function calculateSplit(partyState: PartyState): SplitResult {
  const totalAmount = partyState.split.totalAmount;
  let totalShares = 0;
  partyState.members.forEach((m) => (totalShares += partyState.split.roles[m.id] ?? 1.0));
  if (totalShares === 0 || totalAmount === 0) {
    const zeros: Record<string, number> = {};
    partyState.members.forEach((m) => (zeros[m.id] = 0));
    return { memberAmounts: zeros, collectedTotal: 0, excess: 0 };
  }
  const baseUnit = totalAmount / totalShares;
  let collectedTotal = 0;
  const memberAmounts: Record<string, number> = {};
  partyState.members.forEach((m) => {
    const rounded = Math.ceil((baseUnit * (partyState.split.roles[m.id] ?? 1.0)) / 100) * 100;
    memberAmounts[m.id] = rounded;
    collectedTotal += rounded;
  });
  return { memberAmounts, collectedTotal, excess: collectedTotal - totalAmount };
}

export function SplitTab({ partyState, onUpdate }: Props) {
  const result = calculateSplit(partyState);

  function setRole(mId: string, role: number) {
    onUpdate({ ...partyState, split: { ...partyState.split, roles: { ...partyState.split.roles, [mId]: role } } });
  }

  function setAmount(val: number) {
    onUpdate({ ...partyState, split: { ...partyState.split, totalAmount: val } });
  }

  const roleClass: Record<number, string> = { 1.5: 'r-more', 1.0: 'r-norm', 0.5: 'r-less', 0.0: 'r-zero' };
  const roleColor: Record<number, string> = { 1.5: '#ff8fb0', 1.0: 'var(--accent-bright)', 0.5: '#6ff0b8', 0.0: '#c9ced8' };

  return (
    <div style={{ paddingBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <label className="panel-gold" style={{ padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        <span className="disp" style={{ fontSize: '1.05rem', color: 'var(--accent-bright)' }}>本日のお会計</span>
        {partyState.split.totalAmount <= 0 && (
          <span className="text-muted" style={{ fontSize: '0.75rem' }}>レシートの合計を入れると、ひとりあたりが出ます</span>
        )}
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="chrome num" style={{ fontSize: '1.9rem' }}>¥</span>
          <input
            type="number"
            inputMode="numeric"
            className="input-field num"
            aria-label="お会計金額"
            style={{ fontSize: '2rem', width: 180, textAlign: 'center', color: 'var(--accent-bright)' }}
            placeholder="0"
            value={partyState.split.totalAmount || ''}
            onChange={(e) => setAmount(parseInt(e.target.value) || 0)}
          />
        </span>
      </label>

      {partyState.split.totalAmount > 0 && (
        <section className="panel-neon" style={{ padding: '14px 16px' }}>
          <h2 className="disp text-center" style={{ fontSize: '1.05rem', color: 'var(--accent-bright)' }}>ひとりあたり</h2>
          <p className="text-muted text-center" style={{ fontSize: '0.7rem', marginBottom: 6 }}>100円単位で切り上げ</p>
          <div className="flex flex-col">
            {partyState.members.map((m) => {
              const amount = result.memberAmounts[m.id] ?? 0;
              const role = partyState.split.roles[m.id] ?? 1.0;
              const roleDef = SPLIT_ROLES.find((r) => r.id === role) ?? SPLIT_ROLES[1];
              return (
                <div key={m.id} className="flex justify-between items-center" style={{ padding: '8px 2px', borderBottom: '1px solid rgba(255,213,74,0.25)' }}>
                  <div className="flex flex-col">
                    <span className="disp" style={{ fontSize: '1rem' }}>{m.name}</span>
                    <span style={{ fontSize: '0.7rem', fontWeight: 900, color: roleColor[roleDef.id] }}>{roleDef.label}（計{cupsShown(m)}杯）</span>
                  </div>
                  <span className={amount > 0 ? 'chrome num' : 'num text-muted'} style={{ fontSize: '1.5rem' }}>
                    {formatYen(amount)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-muted" style={{ fontSize: '0.82rem', marginTop: 10 }}>
            <span>集める合計 <b className="num" style={{ color: 'var(--accent-bright)' }}>{formatYen(result.collectedTotal)}</b></span>
            <span>おつり <b className="num" style={{ color: 'var(--accent-bright)' }}>{formatYen(result.excess)}</b></span>
          </div>
        </section>
      )}

      <div>
        <h2 className="disp" style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', marginTop: 6 }}>支払いの割合</h2>
        <p className="text-muted" style={{ fontSize: '0.75rem' }}>よく飲んだ人は多めに、あまり飲んでいない人は少なめに</p>
      </div>
      <div className="flex flex-col gap-2">
        {partyState.members.map((m) => (
          <div key={m.id} className="glass flex justify-between items-center" style={{ padding: '8px 8px 8px 14px', gap: 8 }}>
            <span className="disp" style={{ fontSize: '1rem', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</span>
            <div className="seg" role="group" aria-label={`${m.name}の支払いの割合`}>
              {SPLIT_ROLES.map((role) => {
                const isActive = (partyState.split.roles[m.id] ?? 1.0) === role.id;
                return (
                  <button key={role.id} onClick={() => setRole(m.id, role.id)} aria-pressed={isActive} className={isActive ? roleClass[role.id] : undefined}>
                    {role.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
