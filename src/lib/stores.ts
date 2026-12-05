import type { Party } from '../types';
import { cupsShown } from './station';
import { countableParties } from './titles';

export interface StoreStat {
  key: string;
  storeName: string;
  areaName: string;
  visits: number;
  cups: number;
  perVisit: number;
  /** お会計が入っている回だけで計算。無ければ null */
  yenPerCup: number | null;
  lastVisit: string;
}

const partyCups = (p: Party) => (p.members ?? []).reduce((s, m) => s + cupsShown(m), 0);

// 店名が空の回（エリアだけ・名無し）は店として数えない。同じ店名でもエリアが違えば別の店
export function storeStats(parties: Party[]): StoreStat[] {
  const map = new Map<string, Party[]>();
  countableParties(parties).forEach((p) => {
    const store = (p.storeName ?? '').trim();
    if (!store) return;
    const key = `${(p.areaName ?? '').trim()}|${store}`;
    map.set(key, [...(map.get(key) ?? []), p]);
  });
  return [...map.entries()].map(([key, ps]) => {
    const cups = ps.reduce((s, p) => s + partyCups(p), 0);
    // お会計未入力の回まで分母に入れると1杯が不当に安くなる
    const priced = ps.filter((p) => (p.totalAmount || 0) > 0 && partyCups(p) > 0);
    const pricedCups = priced.reduce((s, p) => s + partyCups(p), 0);
    return {
      key,
      storeName: key.split('|').slice(1).join('|'),
      areaName: key.split('|')[0],
      visits: ps.length,
      cups,
      perVisit: cups / ps.length,
      yenPerCup: pricedCups > 0 ? priced.reduce((s, p) => s + p.totalAmount, 0) / pricedCups : null,
      lastVisit: ps.map((p) => p.startTime).sort().reverse()[0],
    };
  });
}

export const STORE_BOARDS = ['frequent', 'cheap', 'drunk'] as const;
export type StoreBoard = (typeof STORE_BOARDS)[number];

export function rankStores(stats: StoreStat[], board: StoreBoard): StoreStat[] {
  switch (board) {
    case 'frequent':
      return [...stats].sort((a, b) => b.visits - a.visits || b.lastVisit.localeCompare(a.lastVisit));
    case 'cheap':
      return stats.filter((s) => s.yenPerCup !== null).sort((a, b) => a.yenPerCup! - b.yenPerCup!);
    case 'drunk':
      return stats.filter((s) => s.cups > 0).sort((a, b) => b.perVisit - a.perVisit);
  }
}
