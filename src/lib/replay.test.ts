import { describe, it, expect } from 'vitest';
import type { Member } from '../types';
import { emptyDrinks } from './party';
import { buildReplay } from './replay';

function member(id: string, log?: [string, boolean?][]): Member {
  return { id, name: id.toUpperCase(), drinks: emptyDrinks(), megaDrinks: emptyDrinks(), totalDrinks: 0, drinkLog: log?.map(([at, mega]) => ({ at, type: 'beer', mega: !!mega })) };
}

const S = '2026-01-01T10:00:00Z';
const E = '2026-01-01T13:00:00Z';

describe('buildReplay', () => {
  it('記録が無ければ null', () => {
    expect(buildReplay([member('a'), member('b', [])], S, E)).toBeNull();
  });

  it('累積はメガを2杯で数え、記録の無い人は線を出さない', () => {
    const r = buildReplay([member('a', [['2026-01-01T10:30:00Z'], ['2026-01-01T11:00:00Z', true]]), member('b')], S, E)!;
    expect(r.series.map((s) => s.id)).toEqual(['a']);
    expect(r.series[0].points.map((p) => p.cups)).toEqual([0, 1, 3]);
    expect(r.end).toBe(Date.parse(E));
  });

  it('首位交代は単独首位が替わったときだけ。同数では交代しない', () => {
    const r = buildReplay([
      member('a', [['2026-01-01T10:10:00Z'], ['2026-01-01T11:30:00Z']]),
      member('b', [['2026-01-01T10:20:00Z'], ['2026-01-01T10:40:00Z'], ['2026-01-01T12:00:00Z']]),
    ], S, E)!;
    // a 1-0 → 1-1(同数) → b 1-2 → a 2-2(同数) → b 2-3
    expect(r.leadChanges.map((c) => c.id)).toEqual(['a', 'b']);
    expect(r.leadChanges[1].t).toBe(Date.parse('2026-01-01T10:40:00Z'));
  });

  it('開始前の記録は開始時刻に寄せ、終了より後の記録があれば終わりを延ばす', () => {
    const r = buildReplay([member('a', [['2026-01-01T09:50:00Z'], ['2026-01-01T13:30:00Z']])], S, E)!;
    expect(r.series[0].points[1].t).toBe(Date.parse(S));
    expect(r.end).toBe(Date.parse('2026-01-01T13:30:00Z'));
  });
});
