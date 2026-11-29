import { describe, it, expect } from 'vitest';
import { applyDrink, defaultDrinkType, cupsShown } from './station';
import { zeroMember } from './party';

const base = () => zeroMember({ id: 'hiromi', name: 'ひろみ' });

describe('applyDrink', () => {
  it('通常の+1は drinks と totalDrinks を増やす', () => {
    const m = applyDrink(base(), 'sour', false, 1);
    expect(m.drinks.sour).toBe(1);
    expect(m.totalDrinks).toBe(1);
  });

  it('メガの+1は megaDrinks だけを増やし totalDrinks は変えない', () => {
    const m = applyDrink(base(), 'beer', true, 1);
    expect(m.megaDrinks?.beer).toBe(1);
    expect(m.drinks.beer).toBe(0);
    expect(m.totalDrinks).toBe(0);
  });

  it('megaDrinks が無い古いデータにもメガを足せる', () => {
    const { megaDrinks: _omit, ...legacy } = base();
    const m = applyDrink(legacy, 'highball', true, 1);
    expect(m.megaDrinks?.highball).toBe(1);
  });

  it('0から−1しても負にならず totalDrinks もずれない', () => {
    const m = applyDrink(base(), 'beer', false, -1);
    expect(m.drinks.beer).toBe(0);
    expect(m.totalDrinks).toBe(0);
    expect(applyDrink(base(), 'beer', true, -1).megaDrinks?.beer).toBe(0);
  });

  it('時刻を渡した+1は drinkLog に種類・メガ・時刻を積む', () => {
    let m = applyDrink(base(), 'beer', false, 1, '2026-11-29T19:00:00.000Z');
    m = applyDrink(m, 'highball', true, 1, '2026-11-29T19:20:00.000Z');
    expect(m.drinkLog).toEqual([
      { at: '2026-11-29T19:00:00.000Z', type: 'beer', mega: false },
      { at: '2026-11-29T19:20:00.000Z', type: 'highball', mega: true },
    ]);
  });

  it('時刻なしの+1（履歴の後追い編集）は drinkLog に残さない', () => {
    expect(applyDrink(base(), 'beer', false, 1).drinkLog).toBeUndefined();
  });

  it('−1は同じ種類・サイズの最後の記録だけを消す', () => {
    let m = applyDrink(base(), 'beer', false, 1, 't1');
    m = applyDrink(m, 'beer', true, 1, 't2');
    m = applyDrink(m, 'beer', false, 1, 't3');
    m = applyDrink(m, 'beer', false, -1);
    expect(m.drinkLog?.map((e) => e.at)).toEqual(['t1', 't2']);
  });

  it('0杯からの−1は drinkLog に触らない', () => {
    const m = applyDrink(applyDrink(base(), 'sour', false, 1, 't1'), 'beer', false, -1);
    expect(m.drinkLog?.map((e) => e.at)).toEqual(['t1']);
  });

  it('+1してから−1すると元に戻る（取り消し）', () => {
    const m = applyDrink(applyDrink(base(), 'other', false, 1), 'other', false, -1);
    expect(m).toEqual(base());
  });
});

describe('defaultDrinkType', () => {
  it('記録が無ければビール', () => {
    expect(defaultDrinkType(base())).toBe('beer');
  });

  it('メガも含めて最多の種類を返す', () => {
    let m = applyDrink(base(), 'beer', false, 1);
    m = applyDrink(m, 'sour', true, 1);
    m = applyDrink(m, 'sour', false, 1);
    expect(defaultDrinkType(m)).toBe('sour');
  });

  it('同数なら並び順が先の種類', () => {
    let m = applyDrink(base(), 'sour', false, 1);
    m = applyDrink(m, 'highball', false, 1);
    expect(defaultDrinkType(m)).toBe('highball');
  });
});

describe('cupsShown', () => {
  it('通常とメガを合わせた杯数', () => {
    let m = applyDrink(base(), 'beer', false, 1);
    m = applyDrink(m, 'beer', true, 1);
    m = applyDrink(m, 'sour', true, 1);
    expect(cupsShown(m)).toBe(3);
  });
});
