import { describe, it, expect } from 'vitest';
import type { DrinkType, Member, Party } from '../types';
import { emptyDrinks } from './party';
import { badgesOf } from './badges';

const A = { id: 'a', name: 'あ' };
const B = { id: 'b', name: 'い' };

function member(p: { id: string; name: string }, regular: Partial<Record<DrinkType, number>> = {}, mega: Partial<Record<DrinkType, number>> = {}, log?: string[]): Member {
  const drinks = { ...emptyDrinks(), ...regular };
  return {
    id: p.id, name: p.name, drinks, megaDrinks: { ...emptyDrinks(), ...mega },
    totalDrinks: Object.values(drinks).reduce((x, y) => x + y, 0),
    drinkLog: log?.map((at) => ({ at, type: 'beer' as const, mega: false })),
  };
}

let seq = 0;
function party(start: string, members: Member[], ended = true): Party {
  return {
    _docId: `p${seq++}`, areaName: '', storeName: '', startTime: start,
    endTime: ended ? new Date(Date.parse(start) + 2 * 3_600_000).toISOString() : undefined,
    members, totalAmount: 0, splitRoles: {},
  };
}

describe('badgesOf', () => {
  it('最初に条件を満たした回の日付で解除し、メガは2杯で数える', () => {
    const ps = [
      party('2026-01-01T10:00:00Z', [member(A, { beer: 2 }), member(B, { beer: 1 })]),
      party('2026-01-08T10:00:00Z', [member(A, { beer: 6 }, { beer: 2 }), member(B, { beer: 1 })]),
      party('2026-01-15T10:00:00Z', [member(A, { beer: 12 }, { beer: 1 }), member(B, { beer: 1 })]),
    ];
    const a = badgesOf(ps, [A, B]).a;
    expect(a.first).toBe('2026-01-01T10:00:00Z');
    expect(a.mega).toBe('2026-01-08T10:00:00Z');
    expect(a.ten).toBe('2026-01-08T10:00:00Z'); // 6 + メガ2×2 = 10
    expect(a.king).toBe('2026-01-01T10:00:00Z');
  });

  it('1晩の杯数・軒数・種類は午前5時区切りで二次会を足す', () => {
    const ps = [
      party('2026-01-01T10:00:00Z', [member(A, { beer: 5, highball: 1 })]),
      party('2026-01-01T13:00:00Z', [member(A, { sour: 5 })]),
      party('2026-01-01T16:00:00Z', [member(A, { other: 5 })]),
    ];
    const a = badgesOf(ps, [A]).a;
    expect(a.emperor).toBe('2026-01-01T16:00:00Z');
    expect(a.hashigo).toBe('2026-01-01T16:00:00Z');
    expect(a.allTypes).toBe('2026-01-01T16:00:00Z');
  });

  it('連続出場は出なかった回で途切れ、進行中の回は数えない', () => {
    const days = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'];
    const ps = days.map((d, i) => party(`2026-01-${d}T10:00:00Z`, [member(A, { beer: i === 4 ? 0 : 1 })]));
    ps.push(party('2026-01-11T10:00:00Z', [member(A, { beer: 1 })], false));
    const a = badgesOf(ps, [A]).a;
    expect(a.iron).toBe('2026-01-10T10:00:00Z'); // 5回目の欠席で途切れ、6〜10日で5連続
    expect(a.regular).toBeUndefined(); // 出たのは9回（進行中の11日は数えない）
  });

  it('ラストスパートは締め前30分の記録だけを数える', () => {
    const ps = [party('2026-01-01T10:00:00Z', [member(A, { beer: 4 }, {}, ['2026-01-01T10:10:00Z', '2026-01-01T11:35:00Z', '2026-01-01T11:40:00Z', '2026-01-01T11:50:00Z'])])];
    expect(badgesOf(ps, [A]).a.spurt).toBe('2026-01-01T10:00:00Z');
  });
});
