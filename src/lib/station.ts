import { DRINK_TYPES, MEGA_VOLUME_FACTOR } from '../constants';
import type { DrinkType, Member } from '../types';
import { emptyDrinks } from './party';
import { megaTotal } from './alcohol';

// totalDrinks は通常杯だけの合計（メガは megaDrinks 側で別管理）という既存の意味を保つ。
// at を渡すと +1 の時刻を drinkLog に残す。履歴の後追い編集では時刻が嘘になるので呼び出し側が渡さない。
export function applyDrink(member: Member, type: DrinkType, mega: boolean, delta: 1 | -1, at?: string): Member {
  const counts = mega ? (member.megaDrinks ?? emptyDrinks()) : member.drinks;
  const prev = counts[type] || 0;
  const next = Math.max(0, prev + delta);
  if (next === prev) return member;

  const updated: Member = mega
    ? { ...member, megaDrinks: { ...counts, [type]: next } }
    : { ...member, drinks: { ...counts, [type]: next }, totalDrinks: member.totalDrinks + (next - prev) };

  if (delta === 1 && at) {
    updated.drinkLog = [...(member.drinkLog ?? []), { at, type, mega }];
  } else if (delta === -1 && member.drinkLog) {
    // 取り消し・長押しの−1は「最後に押した同じ種類」を消す。時刻の無い杯（編集で足した分）なら消す記録が無いこともある
    let idx = member.drinkLog.length - 1;
    while (idx >= 0 && !(member.drinkLog[idx].type === type && member.drinkLog[idx].mega === mega)) idx--;
    if (idx >= 0) updated.drinkLog = member.drinkLog.filter((_, i) => i !== idx);
  }
  return updated;
}

// その人が今日いちばん多く飲んだ種類（メガ含む）。記録が無ければビール、同数なら DRINK_TYPES の並び順。
export function defaultDrinkType(member: Member): DrinkType {
  let best: DrinkType = 'beer';
  let bestCount = 0;
  for (const d of DRINK_TYPES) {
    const count = (member.drinks[d.id] || 0) + (member.megaDrinks?.[d.id] || 0);
    if (count > bestCount) {
      best = d.id;
      bestCount = count;
    }
  }
  return best;
}

// 据え置き画面で大きく出す杯数。メガを頼んでも数字が増えないと酔った目には押し損ねに見えるため、メガも1杯として足す。
export function cupsShown(member: Member): number {
  return member.totalDrinks + megaTotal(member);
}

// 集計（番付・カルテ）用の杯数。メガは通常サイズ2杯分として数える。
// 宴の最中の表示（cupsShown）は「押したら1増える」ことを優先して1杯のまま。
export function weightedCups(member: Member): number {
  return member.totalDrinks + megaTotal(member) * MEGA_VOLUME_FACTOR;
}
