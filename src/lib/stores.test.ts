import { describe, it, expect } from 'vitest';
import type { Party } from '../types';
import { emptyDrinks } from './party';
import { rankStores, storeStats } from './stores';

let seq = 0;
function party(store: string, area: string, beer: number, amount: number, start = '2026-01-10T12:00:00Z', ended = true): Party {
  return {
    _docId: `p${seq++}`, storeName: store, areaName: area, startTime: start,
    endTime: ended ? new Date(Date.parse(start) + 3_600_000).toISOString() : undefined,
    members: [{ id: 'a', name: 'あ', drinks: { ...emptyDrinks(), beer }, megaDrinks: { ...emptyDrinks(), beer: 1 }, totalDrinks: beer }],
    totalAmount: amount, splitRoles: {},
  };
}

describe('storeStats', () => {
  it('前後の空白を無視して同じ店にまとめ、メガは2杯で数える', () => {
    const [s] = storeStats([party('鳥貴', '渋谷', 2, 4000), party(' 鳥貴 ', '渋谷 ', 4, 0)]);
    expect(s.visits).toBe(2);
    expect(s.cups).toBe(10); // (2+2) + (4+2)
    expect(s.perVisit).toBe(5);
    expect(s.yenPerCup).toBe(1000); // お会計未入力の回は1杯の値段に入れない
  });

  it('店名が空・進行中の回は除き、エリア違いは別の店', () => {
    const stats = storeStats([
      party('', '新宿', 3, 1000),
      party('鳥貴', '渋谷', 3, 1000, undefined, false),
      party('鳥貴', '渋谷', 3, 1000),
      party('鳥貴', '新宿', 3, 1000),
    ]);
    expect(stats.map((s) => s.key).sort()).toEqual(['新宿|鳥貴', '渋谷|鳥貴']);
  });

  it('番付ごとに並べ替え、値段の出ない店は安い順に入れない', () => {
    const stats = storeStats([
      party('A', '', 1, 3000),
      party('B', '', 8, 0),
      party('B', '', 8, 0, '2026-02-10T12:00:00Z'),
      party('C', '', 3, 2500, '2026-03-10T12:00:00Z'),
    ]);
    expect(rankStores(stats, 'frequent').map((s) => s.storeName)).toEqual(['B', 'C', 'A']);
    expect(rankStores(stats, 'cheap').map((s) => s.storeName)).toEqual(['C', 'A']);
    expect(rankStores(stats, 'drunk')[0].storeName).toBe('B');
  });
});
