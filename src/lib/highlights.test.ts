import { describe, it, expect } from 'vitest';
import { rankByCups, kingOf, partyHighlight, lastFinishedParty } from './highlights';
import { zeroMember } from './party';
import type { Member, Party } from '../types';

function member(id: string, total: number, mega = 0): Member {
  const m = zeroMember({ id, name: id });
  return { ...m, drinks: { ...m.drinks, beer: total }, totalDrinks: total, megaDrinks: { ...m.megaDrinks!, beer: mega } };
}

function party(over: Partial<Party>): Party {
  return {
    _docId: 'p', areaName: '', storeName: '', startTime: '2026-11-21T10:00:00Z',
    members: [], totalAmount: 0, splitRoles: {}, ...over,
  };
}

describe('rankByCups', () => {
  it('メガ込みの杯数で順位を付け、同数は同順位にする', () => {
    const ranks = rankByCups([member('a', 4), member('b', 6, 2), member('c', 4), member('d', 5)]);
    expect(ranks).toEqual({ b: 1, d: 2, a: 3, c: 3 });
  });

  it('0杯の人には順位を付けない', () => {
    expect(rankByCups([member('a', 0), member('b', 1)])).toEqual({ a: null, b: 1 });
  });
});

describe('kingOf', () => {
  it('単独首位を王にする', () => {
    expect(kingOf([member('a', 3), member('b', 5)])?.id).toBe('b');
  });

  it('同数首位や全員0杯なら王はいない', () => {
    expect(kingOf([member('a', 5), member('b', 5)])).toBeNull();
    expect(kingOf([member('a', 0), member('b', 0)])).toBeNull();
  });
});

describe('partyHighlight', () => {
  it('総杯数・王・最頻の支払額を返す', () => {
    const h = partyHighlight(party({
      members: [member('a', 4), member('b', 6, 2)],
      memberAmounts: { a: 4200, b: 6300, c: 4200 },
    }));
    expect(h.totalCups).toBe(14); // 4 + 6 + メガ2杯×2
    expect(h.king?.id).toBe('b');
    expect(h.perPerson).toBe(4200);
  });

  it('金額が未入力なら perPerson は null', () => {
    expect(partyHighlight(party({ memberAmounts: { a: 0 } })).perPerson).toBeNull();
  });
});

describe('lastFinishedParty', () => {
  it('終了済みのうち一番新しいものを返し、進行中は除く', () => {
    const old = party({ _docId: 'old', startTime: '2026-11-01T10:00:00Z', endTime: 'x' });
    const recent = party({ _docId: 'recent', startTime: '2026-11-21T10:00:00Z', endTime: 'x' });
    const live = party({ _docId: 'live', startTime: '2026-11-28T10:00:00Z' });
    expect(lastFinishedParty([old, live, recent])?._docId).toBe('recent');
    expect(lastFinishedParty([live])).toBeNull();
  });
});
