import type { Member, Party } from '../types';
import { cupsShown } from './station';

// 同数は同順位（1,2,2,4…）。0杯の人は順位なし（null）にして「全員0杯で全員1位」を避ける
export function rankByCups(members: Member[]): Record<string, number | null> {
  const ranks: Record<string, number | null> = {};
  for (const m of members) {
    const mine = cupsShown(m);
    ranks[m.id] = mine === 0 ? null : 1 + members.filter((o) => cupsShown(o) > mine).length;
  }
  return ranks;
}

// 単独首位のときだけ王を立てる（同数首位は王冠なし）
export function kingOf(members: Member[]): Member | null {
  const sorted = [...members].sort((a, b) => cupsShown(b) - cupsShown(a));
  const [top, second] = sorted;
  if (!top || cupsShown(top) === 0) return null;
  if (second && cupsShown(second) === cupsShown(top)) return null;
  return top;
}

export interface PartyHighlight {
  party: Party;
  totalCups: number;
  king: Member | null;
  perPerson: number | null;
}

export function partyHighlight(party: Party): PartyHighlight {
  const members = party.members ?? [];
  const totalCups = members.reduce((s, m) => s + cupsShown(m), 0);
  const amounts = Object.values(party.memberAmounts ?? {}).filter((a) => a > 0);
  // 傾斜配分で人ごとに額が違うので「ひとりあたり」は最頻の額（＝「ふつう」の人の額）を出す
  const perPerson = amounts.length === 0 ? null : mode(amounts);
  return { party, totalCups, king: kingOf(members), perPerson };
}

// 終了済みの中で一番新しい飲み会
export function lastFinishedParty(history: Party[]): Party | null {
  const done = history.filter((p) => p.endTime);
  if (done.length === 0) return null;
  return done.reduce((a, b) => (new Date(b.startTime).getTime() > new Date(a.startTime).getTime() ? b : a));
}

function mode(values: number[]): number {
  const counts = new Map<number, number>();
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  let best = values[0];
  let bestCount = 0;
  counts.forEach((c, v) => {
    if (c > bestCount) { best = v; bestCount = c; }
  });
  return best;
}
