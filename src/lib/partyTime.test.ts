import { describe, it, expect } from 'vitest';
import { toTimeFields, fromTimeFields } from './partyTime';

const local = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).toISOString();

describe('fromTimeFields', () => {
  it('日付が無ければエラー', () => {
    expect(fromTimeFields({ date: '', start: '', end: '' })).toHaveProperty('error');
  });

  it('時刻が両方空なら endTime = startTime（長さの集計から外す）で、夜の時刻に置く', () => {
    const r = fromTimeFields({ date: '2026-11-20', start: '', end: '' });
    expect(r).toEqual({ startTime: local(2026, 11, 20, 19), endTime: local(2026, 11, 20, 19) });
  });

  it('片方だけの時刻はエラー', () => {
    expect(fromTimeFields({ date: '2026-11-20', start: '19:00', end: '' })).toHaveProperty('error');
    expect(fromTimeFields({ date: '2026-11-20', start: '', end: '22:00' })).toHaveProperty('error');
  });

  it('同じ時刻はエラー', () => {
    expect(fromTimeFields({ date: '2026-11-20', start: '19:00', end: '19:00' })).toHaveProperty('error');
  });

  it('同日内の開始・終了', () => {
    expect(fromTimeFields({ date: '2026-11-20', start: '19:00', end: '22:30' }))
      .toEqual({ startTime: local(2026, 11, 20, 19), endTime: local(2026, 11, 20, 22, 30) });
  });

  it('終了が開始より前なら翌日にまたぐ', () => {
    expect(fromTimeFields({ date: '2026-11-30', start: '20:00', end: '01:15' }))
      .toEqual({ startTime: local(2026, 11, 30, 20), endTime: local(2026, 12, 1, 1, 15) });
  });
});

describe('toTimeFields', () => {
  it('startTime が無ければ空', () => {
    expect(toTimeFields(null)).toEqual({ date: '', start: '', end: '' });
  });

  it('endTime = startTime は時刻不明として空欄で返す', () => {
    const iso = local(2026, 11, 20, 19);
    expect(toTimeFields(iso, iso)).toEqual({ date: '2026-11-20', start: '', end: '' });
  });

  it('通常の回は日付と時刻を返す（またぎも往復で元に戻る）', () => {
    const s = local(2026, 11, 30, 20);
    const e = local(2026, 12, 1, 1, 15);
    const f = toTimeFields(s, e);
    expect(f).toEqual({ date: '2026-11-30', start: '20:00', end: '01:15' });
    expect(fromTimeFields(f)).toEqual({ startTime: s, endTime: e });
  });

  it('進行中（endTime なし）は終了を空で返す', () => {
    expect(toTimeFields(local(2026, 11, 20, 19, 5))).toEqual({ date: '2026-11-20', start: '19:05', end: '' });
  });
});
