import {
  collection, doc, addDoc, setDoc, getDoc, getDocs, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, where, serverTimestamp, arrayRemove, arrayUnion,
  writeBatch, Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { Group, GroupMember, Party, Member } from '../types';
import { membersToMap, membersToArray } from './party';

// groups/<groupId>/parties コレクション参照。groupId は呼び出し元（AppContext の groupInfo）が渡す。
function partiesCollection(groupId: string) {
  return collection(db, 'groups', groupId, 'parties');
}

export async function createGroup(
  groupName: string,
  members: GroupMember[],
  creatorUid: string,
  creatorEmail: string,
  customInviteCode?: string,
): Promise<Group> {
  const inviteCode = customInviteCode || Math.random().toString(36).substring(2, 8).toUpperCase();
  const codeRef = doc(db, 'inviteCodes', inviteCode);
  // 先に存在チェックしてユーザー向けエラーにする。チェック後に競合しても、
  // 既存 doc への batch.set は update 扱いになりルール（update: false）が拒否するため二重登録はない
  if ((await getDoc(codeRef)).exists()) {
    throw new Error('この招待コードはすでに使われています。別のコードを指定してください。');
  }
  const groupRef = doc(collection(db, 'groups'));
  const groupData = {
    name: groupName,
    memberUids: [creatorUid],
    memberEmails: [creatorEmail],
    members,
    inviteCode,
    createdAt: serverTimestamp(),
    createdBy: creatorUid,
  };
  const batch = writeBatch(db);
  batch.set(groupRef, groupData);
  batch.set(codeRef, { groupId: groupRef.id });
  try {
    await batch.commit();
  } catch {
    throw new Error('この招待コードはすでに使われています。別のコードを指定してください。');
  }
  return { id: groupRef.id, ...groupData } as Group;
}

export async function joinGroupByCode(inviteCode: string, uid: string, email: string): Promise<Group> {
  const codeSnap = await getDoc(doc(db, 'inviteCodes', inviteCode));
  if (!codeSnap.exists()) throw new Error('招待コードが見つかりません');
  const groupId = codeSnap.data().groupId as string;

  // 1人1グループの不変条件。対象グループに参加済みならそのまま返す
  const current = await findUserGroup(uid);
  if (current?.id === groupId) return current;
  if (current) throw new Error('既に別のグループに参加しています。先に退出してください。');

  // メンバーになる前は group を読めないため、事前 read なしで自分だけを追加する
  // （arrayUnion の結果がルールの joinsSelf を満たす）
  await updateDoc(doc(db, 'groups', groupId), {
    memberUids: arrayUnion(uid),
    memberEmails: arrayUnion(email),
  });

  // 参加した今なら読める
  const groupSnap = await getDoc(doc(db, 'groups', groupId));
  if (!groupSnap.exists()) throw new Error('グループの取得に失敗しました。');
  return { id: groupSnap.id, ...groupSnap.data() } as Group;
}

export async function updateInviteCode(groupId: string, newCode: string): Promise<string> {
  const code = newCode.trim().toUpperCase();
  if (code.length < 2 || code.length > 16) {
    throw new Error('招待コードは2〜16文字で入力してください。');
  }
  // 旧コードは自グループ doc（メンバーなので読める）から取得する
  const groupSnap = await getDoc(doc(db, 'groups', groupId));
  if (!groupSnap.exists()) throw new Error('グループが見つかりません。');
  const oldCode = groupSnap.data().inviteCode as string;
  if (oldCode === code) return code;

  const newCodeRef = doc(db, 'inviteCodes', code);
  if ((await getDoc(newCodeRef)).exists()) {
    throw new Error('この招待コードはすでに使われています。別のコードを指定してください。');
  }
  const batch = writeBatch(db);
  batch.delete(doc(db, 'inviteCodes', oldCode));
  batch.set(newCodeRef, { groupId });
  batch.update(doc(db, 'groups', groupId), { inviteCode: code });
  try {
    await batch.commit();
  } catch {
    throw new Error('この招待コードはすでに使われています。別のコードを指定してください。');
  }
  return code;
}

// createdAt を ms に変換。serverTimestamp 未反映や旧データの欠損は最古(0)扱いにして順序を安定させる
function createdAtMillis(createdAt: unknown): number {
  return createdAt instanceof Timestamp ? createdAt.toMillis() : 0;
}

export async function findUserGroup(uid: string): Promise<Group | null> {
  const q = query(collection(db, 'groups'), where('memberUids', 'array-contains', uid));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;

  // 複数グループ所属は想定外だが、返す1件を createdAt 最古で決定的にする
  const groups = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Group);
  groups.sort((a, b) => createdAtMillis(a.createdAt) - createdAtMillis(b.createdAt));
  return groups[0];
}

export async function leaveGroup(groupId: string, uid: string, email: string): Promise<void> {
  await updateDoc(doc(db, 'groups', groupId), {
    memberUids: arrayRemove(uid),
    memberEmails: arrayRemove(email),
  });
}

// グループの名簿（members 配列）を丸ごと更新する。removed を含むフル配列を渡すこと。
// parties の members マップとは別物（こちらは配列）。
export async function updateGroupMembers(groupId: string, members: GroupMember[]): Promise<void> {
  await updateDoc(doc(db, 'groups', groupId), { members });
}

export async function createParty(groupId: string, initialData: Partial<Party>): Promise<string> {
  const { members, ...rest } = initialData;
  const docRef = await addDoc(partiesCollection(groupId), {
    ...rest,
    ...(members ? { members: membersToMap(members) } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function deleteParty(groupId: string, partyId: string): Promise<void> {
  await deleteDoc(doc(partiesCollection(groupId), String(partyId)));
}

export async function saveParty(groupId: string, partyData: Party): Promise<void> {
  const partyRef = doc(partiesCollection(groupId), String(partyData.id ?? partyData._docId));
  const { _docId, members, ...rest } = partyData;
  void _docId;
  await setDoc(partyRef, { ...rest, members: membersToMap(members), updatedAt: serverTimestamp() }, { merge: true });
}

// 購読解除は返り値の Unsubscribe を呼び出し元（useEffect の cleanup）が必ず管理する。
// onError は SDK が購読を恒久停止した時のみ発火する（ネットワーク断では発火しない）。
export function listenToParties(
  groupId: string,
  onData: (parties: Party[]) => void,
  onError: (error: Error) => void = console.error,
): Unsubscribe {
  const q = query(partiesCollection(groupId), orderBy('startTime', 'desc'));
  return onSnapshot(q, (snapshot) => {
    const parties: Party[] = [];
    snapshot.forEach((d) => {
      const data = d.data();
      parties.push({ ...data, members: membersToArray(data.members), _docId: d.id } as Party);
    });
    onData(parties);
  }, onError);
}

export function listenToParty(groupId: string, partyId: string, callback: (party: Party) => void): Unsubscribe {
  const partyRef = doc(partiesCollection(groupId), String(partyId));
  return onSnapshot(partyRef, (d) => {
    if (d.exists()) {
      const data = d.data();
      callback({ ...data, members: membersToArray(data.members), _docId: d.id } as Party);
    }
  }, console.error);
}

// 1メンバーのフィールドのみを部分更新する。members.<id> サブツリーだけを書くため、
// 他メンバーの members.<otherId> は Firestore 側で自動マージされ、同時更新が消し合わない。
export async function updateMemberDrinks(groupId: string, partyId: string, member: Member): Promise<void> {
  const ref = doc(db, 'groups', groupId, 'parties', partyId);
  // member.id は Firestore のフィールドパス（members.<id>）に使うため、安全なセグメントである前提。
  // 固定メンバーは英小文字、動的追加は genMemberId()（m_ + base36）で生成し、いずれも安全。
  await updateDoc(ref, {
    [`members.${member.id}`]: member,
    updatedAt: serverTimestamp(),
  });
}

export async function migrateLocalData(groupId: string): Promise<number> {
  const localHistory: Party[] = JSON.parse(localStorage.getItem('drunk_history') || '[]');
  if (localHistory.length === 0) return 0;

  const col = partiesCollection(groupId);
  let migrated = 0;
  for (const party of localHistory) {
    const partyRef = doc(col, String(party.id ?? party._docId));
    const existing = await getDoc(partyRef);
    if (!existing.exists()) {
      const { _docId, ...rest } = party;
      void _docId;
      await setDoc(partyRef, { ...rest, members: membersToMap(membersToArray(party.members)), createdAt: serverTimestamp(), updatedAt: serverTimestamp(), migratedFromLocal: true });
      migrated++;
    }
  }

  if (migrated > 0) {
    localStorage.setItem('drunk_history_backup', localStorage.getItem('drunk_history') ?? '');
    localStorage.removeItem('drunk_history');
  }
  return migrated;
}
