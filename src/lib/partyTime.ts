// 編集画面・後日記録で使う「日付＋開始/終了時刻」の入力と、party の startTime/endTime（ISO）の相互変換。
// 時刻は「開始と終了をセットで入れる」か「両方空」のどちらか。両方空の回は endTime = startTime として
// 保存し、宴の長さを使う集計（titles.ts の durationMs）から外す。
export interface TimeFields {
  date: string;  // YYYY-MM-DD（必須）
  start: string; // HH:MM または ''
  end: string;   // HH:MM または ''
}

// 時刻不明の回の startTime に使う時刻。0時にすると titles.ts の nightKey（朝5時区切り）で前夜扱いになるため夜にしておく
const UNKNOWN_TIME_HOUR = 19;

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function toTimeFields(startTime: string | null, endTime?: string): TimeFields {
  if (!startTime) return { date: '', start: '', end: '' };
  const s = new Date(startTime);
  if (endTime === startTime) return { date: ymd(s), start: '', end: '' };
  return { date: ymd(s), start: hm(s), end: endTime ? hm(new Date(endTime)) : '' };
}

export type TimeResult = { startTime: string; endTime: string } | { error: string };

export function fromTimeFields({ date, start, end }: TimeFields): TimeResult {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!dm) return { error: '日付を選んでください' };
  const [y, mo, d] = [Number(dm[1]), Number(dm[2]) - 1, Number(dm[3])];
  if (!start && !end) {
    const iso = new Date(y, mo, d, UNKNOWN_TIME_HOUR).toISOString();
    return { startTime: iso, endTime: iso };
  }
  const sm = /^(\d{2}):(\d{2})$/.exec(start);
  const em = /^(\d{2}):(\d{2})$/.exec(end);
  if (!sm || !em) return { error: '時刻は開始と終了をセットで入れてください' };
  const s = new Date(y, mo, d, Number(sm[1]), Number(sm[2]));
  const e = new Date(y, mo, d, Number(em[1]), Number(em[2]));
  if (e.getTime() === s.getTime()) return { error: '開始と終了が同じ時刻です' };
  // 終了が開始より前なら日付をまたいだとみなす（19:00〜1:00 など）
  if (e < s) e.setDate(e.getDate() + 1);
  return { startTime: s.toISOString(), endTime: e.toISOString() };
}
