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
