import { MEGA_VOLUME_FACTOR } from '../constants';
import type { Member } from '../types';

export interface ReplaySeries { id: string; name: string; points: { t: number; cups: number }[] }
export interface LeadChange { t: number; id: string; name: string }
export interface Replay { start: number; end: number; series: ReplaySeries[]; leadChanges: LeadChange[] }

// drinkLog（+1 を押した時刻）から累積杯数の階段を作る。記録が1件も無ければ null。
// 後追い編集した杯数は drinkLog に残らないので、最終杯数と一致しないことがある
export function buildReplay(members: Member[], startIso: string, endIso: string): Replay | null {
  const start = Date.parse(startIso);
  const logged = members.filter((m) => m.drinkLog && m.drinkLog.length > 0);
  if (logged.length === 0 || !Number.isFinite(start)) return null;

  const events = logged
    .flatMap((m) => m.drinkLog!.map((e) => ({ id: m.id, t: Math.max(start, Date.parse(e.at)), w: e.mega ? MEGA_VOLUME_FACTOR : 1 })))
    .filter((e) => Number.isFinite(e.t))
    .sort((a, b) => a.t - b.t);
  const end = Math.max(Date.parse(endIso) || start, events[events.length - 1]?.t ?? start, start + 60_000);

  const totals = new Map(logged.map((m) => [m.id, 0]));
  const series = new Map<string, ReplaySeries>(logged.map((m) => [m.id, { id: m.id, name: m.name, points: [{ t: start, cups: 0 }] }]));
  const leadChanges: LeadChange[] = [];
  let leader: string | null = null;

  events.forEach((e, i) => {
    const c = totals.get(e.id)! + e.w;
    totals.set(e.id, c);
    series.get(e.id)!.points.push({ t: e.t, cups: c });
    // 同時刻の記録をまとめて反映してから首位を判定する
    if (events[i + 1]?.t === e.t) return;
    const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]);
    const sole = ranked[0][1] > (ranked[1]?.[1] ?? -1) ? ranked[0][0] : null;
    if (sole && sole !== leader) {
      leader = sole;
      leadChanges.push({ t: e.t, id: sole, name: series.get(sole)!.name });
    }
  });

  return { start, end, series: [...series.values()], leadChanges };
}
