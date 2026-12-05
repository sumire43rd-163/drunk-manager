import { describe, it, expect } from 'vitest';
import type { Member, Party } from '../types';
import { emptyDrinks } from './party';
import { reignsOf } from './reign';

const A = { id: 'a', name: 'あ' };
const B = { id: 'b', name: 'い' };

function member(p: { id: string; name: string }, beer: number): Member {
  return { id: p.id, name: p.name, drinks: { ...emptyDrinks(), beer }, megaDrinks: emptyDrinks(), totalDrinks: beer };
}

let seq = 0;
function party(start: string, a: number, b: number, end: string | null = 'auto'): Party {
  return {
    _docId: `p${seq++}`, areaName: '', storeName: '', startTime: start,
    endTime: end === 'auto' ? new Date(Date.parse(start) + 3_600_000).toISOString() : end ?? undefined,
    members: [member(A, a), member(B, b)], totalAmount: 0, splitRoles: {},
  };
}

const total = (ps: Party[]) => reignsOf(ps, [A, B]).find((r) => r.id === 'total')!;

describe('reignsOf', () => {
  it('宴の無い月を飛ばして連続在位を数える', () => {
    const r = total([
      party('2026-01-10T12:00:00', 5, 1),
      party('2026-03-10T12:00:00', 4, 2),
      party('2026-04-10T12:00:00', 6, 0),
    ]);
    expect(r.current).toEqual([{ id: 'a', name: 'あ', months: 3 }]);
    expect(r.longest).toEqual([{ id: 'a', name: 'あ', months: 3 }]);
    expect(r.history.map((h) => h.month)).toEqual(['2026-04', '2026-03', '2026-01']);
  });

  it('王が替わると在位が途切れ、歴代最長は残る', () => {
    const r = total([
      party('2026-01-10T12:00:00', 5, 1),
      party('2026-02-10T12:00:00', 5, 1),
      party('2026-03-10T12:00:00', 1, 5),
    ]);
    expect(r.current).toEqual([{ id: 'b', name: 'い', months: 1 }]);
    expect(r.longest).toEqual([{ id: 'a', name: 'あ', months: 2 }]);
  });

  it('同率の王はどちらも在位を続ける', () => {
    const r = total([
      party('2026-01-10T12:00:00', 3, 3),
      party('2026-02-10T12:00:00', 4, 4),
    ]);
    expect(r.current.map((h) => h.months)).toEqual([2, 2]);
    expect(r.longest).toHaveLength(2);
  });

  it('進行中の回は数えず、王のいない称号は空', () => {
    const rs = reignsOf([party('2026-01-10T12:00:00', 3, 1, null)], [A, B]);
    expect(rs.every((r) => r.history.length === 0 && r.current.length === 0)).toBe(true);
    const speed = reignsOf([party('2026-01-10T12:00:00', 3, 1)], [A, B]).find((r) => r.id === 'speed')!;
    expect(speed.current).toEqual([]);
    expect(speed.longest).toEqual([]);
  });
});
