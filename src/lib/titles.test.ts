import { describe, it, expect } from 'vitest';
import type { DrinkLogEntry, DrinkType, Member, Party } from '../types';
import { emptyDrinks } from './party';
import { buildKartes, computeMetrics, nightKey, peopleOf, rankBy, titlesOf } from './titles';

const A = { id: 'a', name: 'あ' };
const B = { id: 'b', name: 'い' };
const C = { id: 'c', name: 'う' };

type Spec = { regular?: Partial<Record<DrinkType, number>>; mega?: Partial<Record<DrinkType, number>>; log?: DrinkLogEntry[] };

function member(p: { id: string; name: string }, s: Spec = {}): Member {
  const drinks = { ...emptyDrinks(), ...s.regular };
  const megaDrinks = { ...emptyDrinks(), ...s.mega };
  return { id: p.id, name: p.name, drinks, megaDrinks, totalDrinks: Object.values(drinks).reduce((x, y) => x + y, 0), drinkLog: s.log };
}

let seq = 0;
function party(start: string, members: Member[], opts: { end?: string | null; amounts?: Record<string, number> } = {}): Party {
  const end = opts.end === undefined ? new Date(Date.parse(start) + 3 * 3_600_000).toISOString() : opts.end ?? undefined;
  return { _docId: `p${seq++}`, areaName: '', storeName: '', startTime: start, endTime: end, members, totalAmount: 0, splitRoles: {}, memberAmounts: opts.amounts };
}

const at = (iso: string, type: DrinkType = 'beer', mega = false): DrinkLogEntry => ({ at: iso, type, mega });

describe('computeMetrics', () => {
  it('進行中の回と0杯の人を除き、メガは2杯として数える', () => {
    const ps = [
      party('2026-11-01T10:00:00Z', [member(A, { regular: { beer: 2 }, mega: { beer: 1 } }), member(B)]),
      party('2026-11-02T10:00:00Z', [member(A, { regular: { beer: 9 } })], { end: null }),
    ];
    const ms = computeMetrics(ps, [A, B]);
    expect(ms.map((m) => m.id)).toEqual(['a']);
    expect(ms[0].cups).toBe(4);
    expect(ms[0].megaCups).toBe(1);
    expect(ms[0].megaRate).toBeCloseTo(1 / 3); // メガ率は頼んだ回数の割合
    expect(ms[0].attendance).toBe(1);
  });

  it('出席率と連続出場は期間の全飲み会を分母にする', () => {
    const ps = [
      party('2026-11-01T10:00:00Z', [member(A, { regular: { beer: 1 } }), member(B, { regular: { beer: 1 } })]),
      party('2026-11-02T10:00:00Z', [member(A, { regular: { beer: 1 } }), member(B, { regular: { beer: 1 } })]),
      party('2026-11-03T10:00:00Z', [member(A, { regular: { beer: 1 } }), member(B)]),
      party('2026-11-04T10:00:00Z', [member(A), member(B, { regular: { beer: 1 } })]),
    ];
    const [a, b] = computeMetrics(ps, [A, B]);
    expect(a.attendance).toBe(0.75);
    expect(a.streak).toBe(0);
    expect(a.bestStreak).toBe(3);
    expect(b.streak).toBe(1);
    expect(b.bestStreak).toBe(2);
  });

  it('1晩の最多は午前5時区切りで二次会を足す', () => {
    const ps = [
      party('2026-11-01T11:00:00Z', [member(A, { regular: { beer: 4 } })]), // 20時（JST想定でなくても同じ夜）
      party('2026-11-01T15:30:00Z', [member(A, { regular: { beer: 3 } })]),
    ];
    const [a] = computeMetrics(ps, [A]);
    expect(nightKey(ps[0].startTime)).toBe(nightKey(ps[1].startTime));
    expect(a.bestParty).toBe(4);
    expect(a.bestNight).toBe(7);
    expect(a.perParty).toBe(3.5);
    expect(a.perNight).toBe(7);
  });

  it('1杯の値段は支払額がある回だけで割る', () => {
    const ps = [
      party('2026-11-01T10:00:00Z', [member(A, { regular: { beer: 4 } })], { amounts: { a: 4000 } }),
      party('2026-11-02T10:00:00Z', [member(A, { regular: { beer: 6 } })]),
    ];
    const [a] = computeMetrics(ps, [A]);
    expect(a.yenPerCup).toBe(1000);
    expect(a.paid).toBe(4000);
  });

  it('ペースはまとめ押しを除いた間隔で測り、drinkLog が無ければ null', () => {
    const log = [
      at('2026-11-01T10:00:00Z'),
      at('2026-11-01T10:30:00Z'),
      at('2026-11-01T10:30:05Z'), // まとめ押し
      at('2026-11-01T11:00:00Z'),
    ];
    const ps = [party('2026-11-01T10:00:00Z', [member(A, { regular: { beer: 4 }, log }), member(B, { regular: { beer: 2 } })])];
    const [a, b] = computeMetrics(ps, [A, B]);
    expect(a.pace).toBe(2);
    expect(a.secondDrinkMin).toBe(30);
    expect(b.pace).toBeNull();
  });

  it('ペースもメガは2杯分として数える', () => {
    const log = [at('2026-11-01T10:00:00Z'), at('2026-11-01T10:30:00Z', 'beer', true)];
    const ps = [party('2026-11-01T10:00:00Z', [member(A, { regular: { beer: 1 }, mega: { beer: 1 }, log })])];
    expect(computeMetrics(ps, [A])[0].pace).toBe(4);
  });

  it('後半の勢いとラスト30分は飲み会の時間で区切る', () => {
    const log = [at('2026-11-01T10:10:00Z'), at('2026-11-01T11:40:00Z'), at('2026-11-01T12:40:00Z'), at('2026-11-01T12:50:00Z')];
    const ps = [party('2026-11-01T10:00:00Z', [member(A, { regular: { beer: 4 }, log })])];
    const [a] = computeMetrics(ps, [A]);
    expect(a.lateBoost).toBe(2); // 前半1杯・後半3杯
    expect(a.lastSpurt).toBe(2);
  });

  it('8時間を超える回（終了の押し忘れ）は時間系から除く', () => {
    const log = [at('2026-11-01T10:10:00Z'), at('2026-11-01T10:20:00Z')];
    const ps = [party('2026-11-01T10:00:00Z', [member(A, { regular: { beer: 2 }, log })], { end: '2026-11-02T10:00:00Z' })];
    const [a] = computeMetrics(ps, [A]);
    expect(a.lateBoost).toBeNull();
    expect(a.lastSpurt).toBeNull();
    expect(a.pace).toBe(6); // 間隔は飲み会の時間に依らない
  });

  it('シンクロ相手は共通5回以上・相関0.3以上の最も連動する人', () => {
    const cupsA = [2, 4, 6, 3, 8];
    const cupsB = [3, 5, 7, 4, 9];
    const cupsC = [5, 5, 4, 6, 5];
    const ps = cupsA.map((n, i) => party(`2026-11-0${i + 1}T10:00:00Z`, [
      member(A, { regular: { beer: n } }),
      member(B, { regular: { beer: cupsB[i] } }),
      member(C, { regular: { beer: cupsC[i] } }),
    ]));
    const [a] = computeMetrics(ps, [A, B, C]);
    expect(a.syncPartner?.id).toBe('b');
    expect(computeMetrics(ps.slice(0, 4), [A, B, C])[0].syncPartner).toBeNull();
  });
});

describe('番付', () => {
  const ps = [
    party('2026-11-01T10:00:00Z', [member(A, { regular: { beer: 5 } }), member(B, { regular: { beer: 5 } }), member(C, { regular: { beer: 1 } })]),
  ];

  it('同値は同順位で次の順位は飛ぶ', () => {
    expect(rankBy(computeMetrics(ps, [A, B, C]), 'total').map((r) => r.rank)).toEqual([1, 1, 3]);
  });

  it('同点の王は全員、値0の1位は王にせず、値の出ない称号は空', () => {
    const titles = titlesOf(computeMetrics(ps, [A, B, C]));
    expect(titles).toHaveLength(7);
    expect(titles.find((t) => t.id === 'total')!.winners.map((w) => w.id)).toEqual(['a', 'b']);
    expect(titles.find((t) => t.id === 'mega')!.winners).toEqual([]);
    expect(titles.find((t) => t.id === 'speed')!.winners).toEqual([]);
  });
});

describe('buildKartes', () => {
  it('称号の数でレア度、好みと突出した指標でタイプ名が決まる', () => {
    const ps = [
      party('2026-11-01T10:00:00Z', [member(A, { regular: { highball: 7 }, mega: { highball: 1 } }), member(B, { regular: { beer: 2, sour: 2 } })]),
      party('2026-11-02T10:00:00Z', [member(A, { regular: { highball: 6 } }), member(B, { regular: { highball: 1, other: 2 } })]),
    ];
    const [a, b] = buildKartes(computeMetrics(ps, [A, B]));
    expect(a.rarity).toBe('SSR');
    expect(a.typeName.startsWith('ハイボール一途の')).toBe(true);
    expect(b.rarity).toBe('R'); // 皆勤王は同点で2人とも持つ
    expect(b.typeName.startsWith('浮気性の')).toBe(true);
    expect(a.axes.find((x) => x.label === '量')!.ratio).toBe(1);
    expect(a.neta.length).toBeGreaterThan(0);
  });

  it('1人だけの期間は比べる相手がいないのでネタなし・マイペース', () => {
    const [a] = buildKartes(computeMetrics([party('2026-11-01T10:00:00Z', [member(A, { regular: { beer: 3 } })])], [A]));
    expect(a.neta).toEqual([]);
    expect(a.typeName).toBe('ビール一途のマイペース');
  });
});

describe('peopleOf', () => {
  it('名簿から外した人も、名簿に無いが記録にいる人も含める', () => {
    const ps = [party('2026-11-01T10:00:00Z', [member(C, { regular: { beer: 1 } })])];
    expect(peopleOf([A, B], ps).map((p) => p.id)).toEqual(['a', 'b', 'c']);
  });
});
