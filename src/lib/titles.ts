import { DRINK_TYPES, MEGA_VOLUME_FACTOR, BEER_CAN_GRAMS } from '../constants';
import type { DrinkLogEntry, DrinkType, Member, Party } from '../types';
import { cupsShown } from './station';
import { megaTotal, pureAlcoholGrams } from './alcohol';

// 設計: docs/superpowers/specs/2026-11-29-titles-karte-design.md

export interface Person { id: string; name: string }

const MAX_HOURS = 8;           // これを超える回は終了の押し忘れとみなす
const BATCH_MS = 10_000;       // 直前の記録からこれ以内は「まとめ押し」
const NIGHT_BOUNDARY_HOURS = 5;
const SYNC_MIN_PARTIES = 5;
const SYNC_MIN_CORR = 0.3;

// 進行中の回を入れると皆勤王の分母だけが増える
export function countableParties(parties: Party[]): Party[] {
  return parties.filter((p) => p.endTime);
}

function memberIn(p: Party, id: string): Member | undefined {
  return p.members?.find((m) => m.id === id);
}

// 杯数はメガ＝2杯で数える
function cupsIn(p: Party, id: string): number {
  const m = memberIn(p, id);
  return m ? cupsShown(m) : 0;
}

const weightOf = (e: DrinkLogEntry) => (e.mega ? MEGA_VOLUME_FACTOR : 1);

// 午前5時区切りの日付。0時過ぎに始まった二次会を同じ夜に数える
export function nightKey(iso: string): string {
  const d = new Date(Date.parse(iso) - NIGHT_BOUNDARY_HOURS * 3_600_000);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function durationMs(p: Party): number | null {
  if (!p.endTime) return null;
  const ms = Date.parse(p.endTime) - Date.parse(p.startTime);
  if (!Number.isFinite(ms) || ms <= 0 || ms > MAX_HOURS * 3_600_000) return null;
  return ms;
}

function volumeMl(m: Member): number {
  return DRINK_TYPES.reduce((sum, d) => {
    const cups = (m.drinks?.[d.id] || 0) + (m.megaDrinks?.[d.id] || 0) * MEGA_VOLUME_FACTOR;
    return sum + cups * d.ml;
  }, 0);
}

function sortedEntries(log: DrinkLogEntry[]): { t: number; w: number }[] {
  return log
    .map((e) => ({ t: Date.parse(e.at), w: weightOf(e) }))
    .filter((e) => Number.isFinite(e.t))
    .sort((a, b) => a.t - b.t);
}

// まとめ押しを除いた記録。酔って「さっきの3杯分」と連打した分は間隔の計算を歪めるだけなので捨てる
function paceEntries(log: DrinkLogEntry[]): { t: number; w: number }[] {
  const es = sortedEntries(log);
  return es.filter((e, i) => i === 0 || e.t - es[i - 1].t > BATCH_MS);
}

function mean(xs: number[]): number | null {
  return xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0) / xs.length;
}

function pearson(xs: number[], ys: number[]): number | null {
  const mx = mean(xs)!, my = mean(ys)!;
  let sxy = 0, sxx = 0, syy = 0;
  xs.forEach((x, i) => {
    sxy += (x - mx) * (ys[i] - my);
    sxx += (x - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  });
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

export interface MemberMetrics {
  id: string;
  name: string;
  attended: number;
  cups: number;
  volumeMl: number;
  alcoholG: number;
  megaCups: number;
  perParty: number;
  /** 二次会・三次会を合わせた1晩あたり（午前5時区切り） */
  perNight: number;
  bestParty: number;
  bestNight: number;
  /** ここから下の null は「計算できる回が無い」 */
  pace: number | null;
  secondDrinkMin: number | null;
  lateBoost: number | null;
  lastSpurt: number | null;
  typeShare: Record<DrinkType, number>;
  megaRate: number;
  attendance: number;
  streak: number;
  bestStreak: number;
  paid: number;
  yenPerCup: number | null;
  syncPartner: { id: string; name: string; corr: number } | null;
}

/** 期間内に1回以上参加した人だけを返す。parties は期間で絞り込み済みのもの */
export function computeMetrics(parties: Party[], people: Person[]): MemberMetrics[] {
  const ps = countableParties(parties).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
  const present = people.filter((person) => ps.some((p) => cupsIn(p, person.id) > 0));

  const base = present.map((person): MemberMetrics => {
    const mine = ps.filter((p) => cupsIn(p, person.id) > 0);
    const ms = mine.map((p) => memberIn(p, person.id)!);
    const cups = ms.reduce((s, m) => s + cupsShown(m), 0);
    const orders = ms.reduce((s, m) => s + m.totalDrinks + megaTotal(m), 0);
    const megaCups = ms.reduce((s, m) => s + megaTotal(m), 0);

    const nights = new Map<string, number>();
    mine.forEach((p) => nights.set(nightKey(p.startTime), (nights.get(nightKey(p.startTime)) ?? 0) + cupsIn(p, person.id)));

    const typeShare = Object.fromEntries(DRINK_TYPES.map((d) => [
      d.id,
      ms.reduce((s, m) => s + (m.drinks?.[d.id] || 0) + (m.megaDrinks?.[d.id] || 0) * MEGA_VOLUME_FACTOR, 0) / cups,
    ])) as Record<DrinkType, number>;

    // ペース系は drinkLog がある回だけ
    let intervals = 0, spanMs = 0, early = 0, late = 0;
    const seconds: number[] = [];
    const spurts: number[] = [];
    mine.forEach((p) => {
      const log = memberIn(p, person.id)!.drinkLog;
      if (!log || log.length === 0) return;
      const kept = paceEntries(log);
      if (kept.length >= 2) {
        // 1杯目は起点なので数えない。メガは2杯分
        intervals += kept.slice(1).reduce((s, e) => s + e.w, 0);
        spanMs += kept[kept.length - 1].t - kept[0].t;
        seconds.push((kept[1].t - kept[0].t) / 60_000);
      }
      const dur = durationMs(p);
      if (dur === null) return;
      const start = Date.parse(p.startTime);
      const end = start + dur;
      const all = sortedEntries(log);
      all.forEach((e) => (e.t < start + dur / 2 ? (early += e.w) : (late += e.w)));
      spurts.push(all.filter((e) => e.t >= end - 30 * 60_000).reduce((s, e) => s + e.w, 0));
    });

    let run = 0, bestStreak = 0;
    ps.forEach((p) => {
      run = cupsIn(p, person.id) > 0 ? run + 1 : 0;
      bestStreak = Math.max(bestStreak, run);
    });

    const paid = ps.reduce((s, p) => s + (p.memberAmounts?.[person.id] ?? 0), 0);
    // 支払額が入っていない回（お会計未入力）まで分母に入れると1杯の値段が不当に安くなる
    const priced = mine.filter((p) => (p.memberAmounts?.[person.id] ?? 0) > 0);
    const pricedCups = priced.reduce((s, p) => s + cupsIn(p, person.id), 0);
    const pricedYen = priced.reduce((s, p) => s + (p.memberAmounts?.[person.id] ?? 0), 0);

    return {
      id: person.id,
      name: person.name,
      attended: mine.length,
      cups,
      volumeMl: ms.reduce((s, m) => s + volumeMl(m), 0),
      alcoholG: ms.reduce((s, m) => s + pureAlcoholGrams(m), 0),
      megaCups,
      perParty: cups / mine.length,
      perNight: cups / nights.size,
      bestParty: Math.max(...mine.map((p) => cupsIn(p, person.id))),
      bestNight: Math.max(...nights.values()),
      pace: spanMs > 0 ? intervals / (spanMs / 3_600_000) : null,
      secondDrinkMin: mean(seconds),
      lateBoost: early > 0 ? late / early - 1 : null,
      lastSpurt: mean(spurts),
      typeShare,
      // メガ率は「頼んだ回数」の割合。2杯換算にすると3回に1回のメガが半分に見えてしまう
      megaRate: megaCups / orders,
      attendance: mine.length / ps.length,
      streak: run,
      bestStreak,
      paid,
      yenPerCup: pricedCups > 0 ? pricedYen / pricedCups : null,
      syncPartner: null,
    };
  });

  // シンクロ相手：一緒に出た回の杯数の増減がいちばん連動している人
  return base.map((me) => {
    let best: MemberMetrics['syncPartner'] = null;
    for (const other of base) {
      if (other.id === me.id) continue;
      const both = ps.filter((p) => cupsIn(p, me.id) > 0 && cupsIn(p, other.id) > 0);
      if (both.length < SYNC_MIN_PARTIES) continue;
      const corr = pearson(both.map((p) => cupsIn(p, me.id)), both.map((p) => cupsIn(p, other.id)));
      if (corr !== null && corr >= SYNC_MIN_CORR && (!best || corr > best.corr)) best = { id: other.id, name: other.name, corr };
    }
    return { ...me, syncPartner: best };
  });
}

// ── 番付 ──────────────────────────────────────────

export const TITLE_IDS = ['total', 'sake', 'burst', 'speed', 'average', 'attendance', 'mega'] as const;
export type TitleId = (typeof TITLE_IDS)[number];

interface TitleDef {
  name: string;
  desc: string;
  formula: string;
  value: (m: MemberMetrics) => number | null;
  format: (v: number) => string;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const round1 = (v: number) => Math.round(v * 10) / 10;

export const TITLES: Record<TitleId, TitleDef> = {
  total: { name: '通算王', desc: 'いちばん多く飲んだ人。', formula: '杯数の合計（メガは2杯）', value: (m) => m.cups, format: (v) => `${v}杯` },
  sake: { name: '酒豪王', desc: 'いちばん肝臓を働かせた人。', formula: '純アルコール量の合計', value: (m) => m.alcoholG, format: (v) => `${Math.round(v)}g` },
  burst: { name: '一撃王', desc: '1軒でいちばん飲んだ人。', formula: '1軒での杯数の最大', value: (m) => m.bestParty, format: (v) => `${v}杯` },
  speed: { name: '最速王', desc: 'いちばん速いペースで飲む人。', formula: '1時間あたりの杯数（1杯ごとの記録がある回のみ）', value: (m) => m.pace, format: (v) => `${round1(v)}杯/h` },
  average: { name: 'アベレージ王', desc: '1軒あたりよく飲む人。', formula: '杯数 ÷ 参加回数', value: (m) => m.perParty, format: (v) => `${round1(v)}杯` },
  attendance: { name: '皆勤王', desc: 'よく来る人。', formula: '参加回数 ÷ この期間の飲み会数（1杯以上で参加）', value: (m) => m.attendance, format: pct },
  mega: { name: 'メガ王', desc: 'メガをいちばん頼んだ人。', formula: 'メガを頼んだ回数', value: (m) => m.megaCups, format: (v) => `${v}回` },
};

export interface RankRow { id: string; name: string; value: number; rank: number }

// 同値は同順位で、次の順位は人数分飛ぶ。値が出ない人は並べない
function rankRows(metrics: MemberMetrics[], value: (m: MemberMetrics) => number | null, higherIsBetter = true): RankRow[] {
  const scored = metrics
    .map((m) => ({ id: m.id, name: m.name, value: value(m) }))
    .filter((r): r is { id: string; name: string; value: number } => r.value !== null)
    .sort((a, b) => (higherIsBetter ? b.value - a.value : a.value - b.value));
  const rows: RankRow[] = [];
  scored.forEach((s, i) => {
    const prev = rows[i - 1];
    rows.push({ ...s, rank: prev && prev.value === s.value ? prev.rank : i + 1 });
  });
  return rows;
}

export function rankBy(metrics: MemberMetrics[], id: TitleId): RankRow[] {
  return rankRows(metrics, TITLES[id].value);
}

export interface TitleResult { id: TitleId; name: string; winners: RankRow[] }

// 王がいない称号も枠を残す。値0の1位は「全員0」なので王にしない
export function titlesOf(metrics: MemberMetrics[]): TitleResult[] {
  return TITLE_IDS.map((id) => ({
    id,
    name: TITLES[id].name,
    winners: rankBy(metrics, id).filter((r) => r.rank === 1 && r.value > 0),
  }));
}

// ── カルテ ──────────────────────────────────────────

export type Rarity = 'SSR' | 'SR' | 'R' | 'N';

export interface Axis { label: string; ratio: number }
export interface Neta { big: string; caption: string }

export interface Karte {
  metrics: MemberMetrics;
  rarity: Rarity;
  titles: string[];
  typeName: string;
  axes: Axis[];
  neta: Neta[];
}

interface Facet {
  key: string;
  label: string;
  value: (m: MemberMetrics) => number | null;
  higherIsBetter: boolean;
  /** タイプ名の二つ名。突出したときに付く */
  epithet?: string;
  big: (v: number) => string;
}

const FACETS: Facet[] = [
  { key: 'cups', label: '通算杯数', value: (m) => m.cups, higherIsBetter: true, epithet: '大酒飲み', big: (v) => `通算 ${v}杯` },
  { key: 'alcohol', label: '肝臓', value: (m) => m.alcoholG, higherIsBetter: true, epithet: '鉄の肝臓', big: (v) => `缶ビール ${Math.round(v / BEER_CAN_GRAMS)}本分` },
  { key: 'volume', label: '飲んだ総量', value: (m) => m.volumeMl, higherIsBetter: true, big: (v) => `2Lペット ${Math.round(v / 2000)}本分` },
  { key: 'perParty', label: '1軒あたり', value: (m) => m.perParty, higherIsBetter: true, epithet: '一軒入魂', big: (v) => `1軒 ${round1(v)}杯` },
  { key: 'bestNight', label: '1晩の最多', value: (m) => m.bestNight, higherIsBetter: true, big: (v) => `1晩 ${v}杯` },
  { key: 'pace', label: 'ペース', value: (m) => m.pace, higherIsBetter: true, epithet: 'スプリンター', big: (v) => `1時間 ${round1(v)}杯` },
  { key: 'second', label: '2杯目までの時間', value: (m) => m.secondDrinkMin, higherIsBetter: false, big: (v) => `2杯目まで ${Math.round(v)}分` },
  { key: 'late', label: '後半の勢い', value: (m) => m.lateBoost, higherIsBetter: true, epithet: '尻上がり', big: (v) => `後半 ${v >= 0 ? '+' : ''}${pct(v)}` },
  { key: 'mega', label: 'メガ率', value: (m) => m.megaRate, higherIsBetter: true, epithet: 'メガ使い', big: (v) => `メガ率 ${pct(v)}` },
  { key: 'attendance', label: '出席率', value: (m) => m.attendance, higherIsBetter: true, epithet: '皆勤の鬼', big: (v) => `出席率 ${pct(v)}` },
  { key: 'yen', label: '1杯の値段', value: (m) => m.yenPerCup, higherIsBetter: false, epithet: '倹約家', big: (v) => `1杯 ${Math.round(v)}円` },
];

// その人の値がグループ平均から「良い向き」にどれだけ離れているか（割合）。比べる相手がいなければ null
function standout(f: Facet, me: MemberMetrics, all: MemberMetrics[]): number | null {
  const v = f.value(me);
  const vals = all.map(f.value).filter((x): x is number => x !== null);
  if (v === null || vals.length < 2) return null;
  const avg = mean(vals)!;
  if (avg === 0) return null;
  return f.higherIsBetter ? (v - avg) / avg : (avg - v) / avg;
}

const TYPE_LABEL: Record<DrinkType, string> = { beer: 'ビール', highball: 'ハイボール', sour: 'サワー', other: '変わり種' };

function typePrefix(m: MemberMetrics): string {
  const [top, share] = (Object.entries(m.typeShare) as [DrinkType, number][]).reduce((a, b) => (b[1] > a[1] ? b : a));
  if (share >= 0.6) return `${TYPE_LABEL[top]}一途の`;
  if (share < 0.4) return '浮気性の';
  return `${TYPE_LABEL[top]}好きの`;
}

function rarityOf(count: number): Rarity {
  if (count >= 3) return 'SSR';
  if (count === 2) return 'SR';
  if (count === 1) return 'R';
  return 'N';
}

const AXES: { label: string; value: (m: MemberMetrics) => number | null; higherIsBetter: boolean }[] = [
  { label: '量', value: (m) => m.cups, higherIsBetter: true },
  { label: '肝臓', value: (m) => m.alcoholG, higherIsBetter: true },
  { label: '1軒', value: (m) => m.perParty, higherIsBetter: true },
  { label: 'メガ', value: (m) => m.megaRate, higherIsBetter: true },
  { label: '出席', value: (m) => m.attendance, higherIsBetter: true },
  { label: 'コスパ', value: (m) => m.yenPerCup, higherIsBetter: false },
];

// グループ内の最大を満点にする。絶対値の目盛りだと全員の形が似てしまう
function axisRatio(a: (typeof AXES)[number], me: MemberMetrics, all: MemberMetrics[]): number {
  const v = a.value(me);
  const vals = all.map(a.value).filter((x): x is number => x !== null && x > 0);
  if (v === null || v <= 0 || vals.length === 0) return 0;
  return a.higherIsBetter ? v / Math.max(...vals) : Math.min(...vals) / v;
}

export function rankCaption(f: Facet, me: MemberMetrics, all: MemberMetrics[]): string {
  const rows = rankRows(all, f.value, f.higherIsBetter);
  const row = rows.find((r) => r.id === me.id);
  if (!row) return f.label;
  return row.rank === 1 ? `${f.label}がグループ1位` : `${f.label}は${rows.length}人中${row.rank}位`;
}

export function buildKartes(metrics: MemberMetrics[]): Karte[] {
  const titles = titlesOf(metrics);
  return metrics.map((me) => {
    const held = titles.filter((t) => t.winners.some((w) => w.id === me.id)).map((t) => t.name);
    const scored = FACETS
      .map((f) => ({ f, s: standout(f, me, metrics) }))
      .filter((x): x is { f: Facet; s: number } => x.s !== null && x.s > 0)
      .sort((a, b) => b.s - a.s);

    const epithet = scored.find((x) => x.f.epithet)?.f.epithet ?? 'マイペース';
    const neta: Neta[] = scored.slice(0, 3).map(({ f }) => ({ big: f.big(f.value(me)!), caption: rankCaption(f, me, metrics) }));
    if (me.syncPartner && neta.length < 3) neta.push({ big: me.syncPartner.name, caption: 'とシンクロして飲む' });

    return {
      metrics: me,
      rarity: rarityOf(held.length),
      titles: held,
      typeName: `${typePrefix(me)}${epithet}`,
      axes: AXES.map((a) => ({ label: a.label, ratio: axisRatio(a, me, metrics) })),
      neta,
    };
  });
}

/** 名簿（外した人も含む）と、名簿に無いが記録に残っている人をまとめる */
export function peopleOf(groupMembers: Person[], parties: Party[]): Person[] {
  const byId = new Map(groupMembers.map((m) => [m.id, { id: m.id, name: m.name }]));
  parties.forEach((p) => p.members?.forEach((m) => { if (!byId.has(m.id)) byId.set(m.id, { id: m.id, name: m.name }); }));
  return [...byId.values()];
}
