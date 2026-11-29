import { describe, it, expect, vi } from 'vitest';
import { loadLastGroupId, pickActiveGroup, saveLastGroupId } from './activeGroup';
import type { Group } from '../types';

const g = (id: string) => ({ id, name: '', memberUids: [], memberEmails: [], members: [], inviteCode: id }) as Group;

describe('pickActiveGroup', () => {
  it('前回のクラブに所属していればそれを開く', () => {
    expect(pickActiveGroup([g('a'), g('b')], 'b')?.id).toBe('b');
  });

  it('前回のクラブを抜けていたら先頭を開く', () => {
    expect(pickActiveGroup([g('a'), g('b')], 'gone')?.id).toBe('a');
  });

  it('記録がなければ先頭を開く', () => {
    expect(pickActiveGroup([g('a'), g('b')], null)?.id).toBe('a');
  });

  it('所属クラブが無ければ null', () => {
    expect(pickActiveGroup([], 'a')).toBeNull();
  });
});

describe('最後のクラブの保存', () => {
  it('保存したキーで読み戻せる', () => {
    const setItem = vi.fn();
    saveLastGroupId('abc', { setItem } as unknown as Storage);
    expect(setItem).toHaveBeenCalledWith('drunk_last_group', 'abc');
    const getItem = vi.fn(() => 'abc');
    expect(loadLastGroupId({ getItem } as unknown as Storage)).toBe('abc');
    expect(getItem).toHaveBeenCalledWith('drunk_last_group');
  });
});
