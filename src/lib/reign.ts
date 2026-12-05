import type { Party } from '../types';
import { computeMetrics, countableParties, titlesOf, TITLE_IDS, TITLES } from './titles';
import type { Person, RankRow, TitleId } from './titles';

export interface MonthKing {
  /** YYYY-MM */
  month: string;
  winners: RankRow[];
}

export interface Holder { id: string; name: string; months: number }

export interface TitleReign {
  id: TitleId;
  name: string;
  /** 宴のあった月だけ、新しい順 */
  history: MonthKing[];
  /** 最新月の王と、そこまでの連続在位月数。最新月に王がいなければ空 */
  current: Holder[];
  /** 歴代最長の連続在位（同率は全員） */
  longest: Holder[];
}

function monthOf(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(month: string): string {
  const [y, m] = month.split('-');
  return `${y}年${Number(m)}月`;
}

// 宴の無い月は数えない（在位は途切れない）。宴があって王がいない月は途切れる
export function reignsOf(parties: Party[], people: Person[]): TitleReign[] {
  const byMonth = new Map<string, Party[]>();
  countableParties(parties).forEach((p) => {
    const k = monthOf(p.startTime);
    byMonth.set(k, [...(byMonth.get(k) ?? []), p]);
  });
  const months = [...byMonth.keys()].sort();
  const titlesByMonth = months.map((month) => ({ month, titles: titlesOf(computeMetrics(byMonth.get(month)!, people)) }));

  return TITLE_IDS.map((id) => {
    const oldestFirst: MonthKing[] = titlesByMonth.map(({ month, titles }) => ({
      month,
      winners: titles.find((t) => t.id === id)!.winners,
    }));

    const names = new Map<string, string>();
    const run = new Map<string, number>();
    const best = new Map<string, number>();
    oldestFirst.forEach(({ winners }) => {
      const ids = new Set(winners.map((w) => w.id));
      winners.forEach((w) => names.set(w.id, w.name));
      [...run.keys()].forEach((pid) => { if (!ids.has(pid)) run.delete(pid); });
      ids.forEach((pid) => {
        const r = (run.get(pid) ?? 0) + 1;
        run.set(pid, r);
        best.set(pid, Math.max(best.get(pid) ?? 0, r));
      });
    });

    const latest = oldestFirst[oldestFirst.length - 1];
    const current = latest ? latest.winners.map((w) => ({ id: w.id, name: w.name, months: run.get(w.id) ?? 0 })) : [];
    const top = Math.max(0, ...best.values());
    const longest = top === 0 ? [] : [...best.entries()].filter(([, v]) => v === top).map(([pid, v]) => ({ id: pid, name: names.get(pid)!, months: v }));

    return { id, name: TITLES[id].name, history: [...oldestFirst].reverse(), current, longest };
  });
}
