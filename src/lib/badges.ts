import { DRINK_TYPES, MEGA_VOLUME_FACTOR } from '../constants';
import type { DrinkType, Party } from '../types';
import { cupsShown } from './station';
import { megaTotal } from './alcohol';
import { kingOf } from './highlights';
import { countableParties, nightKey } from './titles';
import type { Person } from './titles';

export const BADGES = [
  { id: 'first', name: '初陣', cond: '初めて宴に出る' },
  { id: 'mega', name: 'メガデビュー', cond: 'メガを初めて頼む' },
  { id: 'ten', name: '二桁の壁', cond: '1軒で10杯' },
  { id: 'emperor', name: '夜の帝王', cond: '1晩で15杯（二次会込み）' },
  { id: 'hashigo', name: 'はしご酒', cond: '1晩で3軒' },
  { id: 'allTypes', name: '全種制覇', cond: '1晩で4種類すべて飲む' },
  { id: 'regular', name: '常連', cond: '通算10回出る' },
  { id: 'hundred', name: '百杯達成', cond: '通算100杯' },
  { id: 'iron', name: '鉄人', cond: '5回連続で出る' },
  { id: 'king', name: '王の器', cond: '今夜の王に初めてなる' },
  { id: 'kingFive', name: '五冠', cond: '今夜の王を通算5回' },
  { id: 'spurt', name: 'ラストスパート', cond: '締め前30分で3杯（1杯ごとの記録がある回）' },
] as const;

export type BadgeId = (typeof BADGES)[number]['id'];
/** 解除したバッジ → 解除した回の開始時刻 */
export type Unlocked = Partial<Record<BadgeId, string>>;

interface Night { cups: number; visits: number; types: Set<DrinkType> }

// 時系列に1回ずつ見て、最初に条件を満たした回の日付を残す。期間ではなく生涯の実績
export function badgesOf(parties: Party[], people: Person[]): Record<string, Unlocked> {
  const ps = countableParties(parties).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
  const result: Record<string, Unlocked> = {};

  people.forEach((person) => {
    const got: Unlocked = {};
    const unlock = (id: BadgeId, at: string) => { got[id] ??= at; };
    const nights = new Map<string, Night>();
    let attended = 0, total = 0, streak = 0, kings = 0;

    ps.forEach((p) => {
      const m = p.members?.find((x) => x.id === person.id);
      const cups = m ? cupsShown(m) : 0;
      // 連続出場は computeMetrics と同じく、出なかった回で途切れる
      if (!m || cups === 0) { streak = 0; return; }
      const at = p.startTime;
      attended++; total += cups; streak++;

      unlock('first', at);
      if (megaTotal(m) > 0) unlock('mega', at);
      if (cups >= 10) unlock('ten', at);
      if (attended >= 10) unlock('regular', at);
      if (total >= 100) unlock('hundred', at);
      if (streak >= 5) unlock('iron', at);

      const key = nightKey(p.startTime);
      const n = nights.get(key) ?? { cups: 0, visits: 0, types: new Set<DrinkType>() };
      n.cups += cups; n.visits++;
      DRINK_TYPES.forEach((d) => { if ((m.drinks?.[d.id] || 0) + (m.megaDrinks?.[d.id] || 0) > 0) n.types.add(d.id); });
      nights.set(key, n);
      if (n.cups >= 15) unlock('emperor', at);
      if (n.visits >= 3) unlock('hashigo', at);
      if (n.types.size === DRINK_TYPES.length) unlock('allTypes', at);

      if (kingOf(p.members ?? [])?.id === person.id) {
        kings++;
        unlock('king', at);
        if (kings >= 5) unlock('kingFive', at);
      }

      if (m.drinkLog?.length && p.endTime) {
        const from = Date.parse(p.endTime) - 30 * 60_000;
        const late = m.drinkLog.filter((e) => Date.parse(e.at) >= from).reduce((s, e) => s + (e.mega ? MEGA_VOLUME_FACTOR : 1), 0);
        if (late >= 3) unlock('spurt', at);
      }
    });
    result[person.id] = got;
  });
  return result;
}
