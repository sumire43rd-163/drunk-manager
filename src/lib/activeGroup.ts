import type { Group } from '../types';

// 複数クラブ所属時に「最後に開いていたクラブ」を端末ごとに覚える
const LAST_GROUP_KEY = 'drunk_last_group';

export function loadLastGroupId(storage: Pick<Storage, 'getItem'> = localStorage): string | null {
  return storage.getItem(LAST_GROUP_KEY);
}

export function saveLastGroupId(groupId: string, storage: Pick<Storage, 'setItem'> = localStorage): void {
  storage.setItem(LAST_GROUP_KEY, groupId);
}

// 前回のクラブにまだ所属していればそれ、抜けていれば先頭（createdAt 最古）を開く
export function pickActiveGroup(groups: Group[], lastId: string | null): Group | null {
  return groups.find((g) => g.id === lastId) ?? groups[0] ?? null;
}
