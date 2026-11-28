import { DRINK_TYPES } from '../constants';
import type { DrinkType, Member } from '../types';
import { emptyDrinks } from './party';
import { megaTotal } from './alcohol';

// totalDrinks は通常杯だけの合計（メガは megaDrinks 側で別管理）という既存の意味を保つ。
export function applyDrink(member: Member, type: DrinkType, mega: boolean, delta: 1 | -1): Member {
  if (mega) {
    const current = member.megaDrinks ?? emptyDrinks();
    return { ...member, megaDrinks: { ...current, [type]: Math.max(0, (current[type] || 0) + delta) } };
  }
  const prev = member.drinks[type] || 0;
  const next = Math.max(0, prev + delta);
  return { ...member, drinks: { ...member.drinks, [type]: next }, totalDrinks: member.totalDrinks + (next - prev) };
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
