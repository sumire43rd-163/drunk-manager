# セキュリティ強化（allowlist 個別化＋招待コード逆引き）実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 許可リストのメール露出と招待コードの秘匿性欠如を、「自分に関係する1ドキュメントだけ get できる」構造への移行で解消する。

**Architecture:** ①許可リストを `allowlist/{小文字メール}` の個別ドキュメント（自分のみ get 可・list 禁止）に分割 ②招待コードを `inviteCodes/{code} → {groupId}` の逆引き（get のみ・作成は getAfter でメンバー本人限定）に移行し一意性を doc ID の構造保証にする ③groups の read をメンバー限定化。3段階それぞれでテストスイート green を維持する。スペック: `docs/superpowers/specs/2026-07-03-security-hardening-design.md`

**Tech Stack:** Firestore Security Rules v2（exists / getAfter / writeBatch）/ React 19 + TypeScript / Vitest + @firebase/rules-unit-testing

## Global Constraints

- Firestore の**既存データ形状**（groups / parties のフィールド）は変更しない。新コレクション追加のみ
- groups の create / update / delete ルールと parties ルールは**一切変更しない**（joinsSelf / leavesSelf / editsSettings / editsRoster は現行のまま）
- UI（全ビュー・App.tsx）は一切変更しない。触るのは `firestore.rules` / `src/lib/auth.ts` / `src/lib/db.ts` / `src/lib/db.test.ts` / `docs/migration-2026-07-03.md` のみ
- UI 文言・コメントは日本語。新規依存パッケージの追加禁止
- コミットメッセージは `type: 内容` 形式＋各コミットに `-m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"`
- **各タスク末で `npm run test:emulators` green を維持する**（前回と違い build が赤になる工程はない。db.ts のシグネチャは全関数不変）
- 本番へのルールデプロイ・push はこの計画の範囲外（マージ後にオーナーのコンソール作業と合わせて別途実施）

---

### Task 1: allowlist 個別化（ルール＋auth.ts＋テストセットアップ）

**Files:**
- Modify: `firestore.rules`（全面置き換え。この段階では allowlist/isAllowed のみ変更）
- Modify: `src/lib/auth.ts:5-14`（isUserAllowed）
- Test: `src/lib/db.test.ts`（セットアップ変更＋allowlist ルールテスト追加）

**Interfaces:**
- Consumes: なし（起点タスク）
- Produces: `allowlist/{小文字メール}` コレクション（ルール: 本人 get のみ）/ ルール関数 `isAllowed()` = `exists(/allowlist/$(request.auth.token.email.lower()))` / テストヘルパー `seedAllowlist(): Promise<void>` / `isUserAllowed(email: string): Promise<boolean>`（シグネチャ不変）

- [ ] **Step 1: db.test.ts のセットアップを allowlist 方式に変更**

`beforeAll`（89〜115行目）と `afterEach`（117〜133行目）の `config/allowedUsers` 投入を共通ヘルパーに置き換える。まず `let testEnv: RulesTestEnvironment;` の直後（61行目付近）にヘルパーを追加:

```typescript
// ルールが要求する許可リスト（allowlist/{小文字メール}・1人1ドキュメント）を投入する
async function seedAllowlist(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adminDb = ctx.firestore();
    for (const email of [USER_A.email, USER_B.email]) {
      await adminDb.collection('allowlist').doc(email.toLowerCase()).set({ addedAt: '2026-07-03' });
    }
  });
}
```

`beforeAll` 末尾の `config/allowedUsers` 書き込みブロック（107〜114行目）を次に置き換え:

```typescript
  // ルールが要求する許可リストを投入
  await seedAllowlist();
```

`afterEach` の再投入ブロック（123〜130行目、「allowedUsers は each で消えるので再投入」のコメントごと）を次に置き換え:

```typescript
  // 許可リストは clearFirestore で消えるので再投入
  await seedAllowlist();
```

- [ ] **Step 2: allowlist の新ルール検証テストを追加**

ファイル末尾に新しい describe を追加:

```typescript
describe('allowlist のアクセス制御', () => {
  it('自分の allowlist ドキュメントは get できる', async () => {
    const aCtx = testEnv.authenticatedContext(USER_A.uid, { email: USER_A.email });
    await assertSucceeds(aCtx.firestore().collection('allowlist').doc(USER_A.email.toLowerCase()).get());
  });

  it('他人の allowlist ドキュメントは get できない（メール露出の防止）', async () => {
    const aCtx = testEnv.authenticatedContext(USER_A.uid, { email: USER_A.email });
    await assertFails(aCtx.firestore().collection('allowlist').doc(USER_B.email.toLowerCase()).get());
  });

  it('allowlist の list は拒否される', async () => {
    const aCtx = testEnv.authenticatedContext(USER_A.uid, { email: USER_A.email });
    await assertFails(aCtx.firestore().collection('allowlist').get());
  });

  it('allowlist への write は拒否される', async () => {
    const aCtx = testEnv.authenticatedContext(USER_A.uid, { email: USER_A.email });
    await assertFails(
      aCtx.firestore().collection('allowlist').doc('evil@example.com').set({ addedAt: 'x' }),
    );
  });
});
```

- [ ] **Step 3: テストを実行して失敗を確認（RED）**

Run: `npm run test:emulators`
Expected: 追加した4本のうち「自分の get」が FAIL（旧ルールに allowlist の match が無く default deny）。既存テストも `config/allowedUsers` が投入されなくなったため isAllowed() が false になり大量 FAIL する。これが期待どおりの RED。

- [ ] **Step 4: firestore.rules を以下に全面置き換え**

変更点は `isAllowed()` の中身・`allowlist` match の追加・`config/allowedUsers` match の削除の3つだけ。**groups / parties のルールは現行と完全に同一**であること（diff で確認する）:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function isAuthenticated() {
      return request.auth != null;
    }

    // 許可判定: 自分のメール（小文字）の allowlist ドキュメントが存在するか
    function isAllowed() {
      return isAuthenticated() &&
        exists(/databases/$(database)/documents/allowlist/$(request.auth.token.email.lower()));
    }

    function isMember(groupId) {
      return isAuthenticated() &&
        request.auth.uid in
          get(/databases/$(database)/documents/groups/$(groupId)).data.memberUids;
    }

    // 変更されたトップレベルキーの集合
    function changedKeys() {
      return request.resource.data.diff(resource.data).affectedKeys();
    }

    // 参加: 自分の uid/email だけを追加（他人の uid・email 詐称は不可）
    function joinsSelf() {
      return changedKeys().hasOnly(['memberUids', 'memberEmails'])
        && !(request.auth.uid in resource.data.memberUids)
        && request.resource.data.memberUids.toSet()
             == resource.data.memberUids.toSet().union([request.auth.uid].toSet())
        && request.resource.data.memberEmails.toSet()
             == resource.data.memberEmails.toSet().union([request.auth.token.email].toSet());
    }

    // 退会: 自分の uid/email だけを削除
    function leavesSelf() {
      return changedKeys().hasOnly(['memberUids', 'memberEmails'])
        && (request.auth.uid in resource.data.memberUids)
        && request.resource.data.memberUids.toSet()
             == resource.data.memberUids.toSet().difference([request.auth.uid].toSet())
        && request.resource.data.memberEmails.toSet()
             == resource.data.memberEmails.toSet().difference([request.auth.token.email].toSet());
    }

    // 設定変更: 既存メンバーが招待コードのみ変更
    function editsSettings(groupId) {
      return isMember(groupId)
        && changedKeys().hasOnly(['inviteCode']);
    }

    // 名簿変更: 既存メンバーが members 配列のみを変更
    function editsRoster(groupId) {
      return isMember(groupId)
        && changedKeys().hasOnly(['members']);
    }

    // 許可リスト: 本人のドキュメントの get のみ（list 禁止 = 他人のメールは見えない）
    match /allowlist/{email} {
      allow get: if isAuthenticated() && request.auth.token.email.lower() == email;
      allow list: if false;
      allow write: if false;
    }

    match /groups/{groupId} {
      allow read:   if isAllowed();
      // 作成者本人だけが初期メンバー（他人を初期メンバーに含めることは不可）
      allow create: if isAllowed()
                       && request.resource.data.memberUids == [request.auth.uid]
                       && request.resource.data.memberEmails == [request.auth.token.email];
      allow update: if isAllowed() && (joinsSelf() || leavesSelf() || editsSettings(groupId) || editsRoster(groupId));
      allow delete: if false;

      match /parties/{partyId} {
        allow read, write: if isAllowed() && isMember(groupId);
      }
    }
  }
}
```

- [ ] **Step 5: src/lib/auth.ts の isUserAllowed を書き換え**

```typescript
export async function isUserAllowed(email: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'allowlist', email.toLowerCase()));
    return snap.exists();
  } catch (err) {
    console.error('許可確認に失敗:', err);
    return false;
  }
}
```

シグネチャ不変のため App.tsx は触らない。import 行（`doc, getDoc` は既に import 済み）も変更不要。

- [ ] **Step 6: テストを実行して green を確認（GREEN）**

Run: `npm run test:emulators`
Expected: 全 PASS（既存テスト＋新規4本）。

- [ ] **Step 7: Commit**

```bash
git add firestore.rules src/lib/auth.ts src/lib/db.test.ts
git commit -m "feat: 許可リストをallowlist個別ドキュメントに移行しメール露出を解消" -m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 2: 招待コードの逆引きコレクション化（ルール＋db.ts 3関数）

**Files:**
- Modify: `firestore.rules`（inviteCodes match の追加のみ）
- Modify: `src/lib/db.ts:1-8`（import）、`:15-37`（createGroup）、`:39-59`（joinGroupByCode）、`:61-71`（updateInviteCode）
- Test: `src/lib/db.test.ts`

**Interfaces:**
- Consumes: Task 1 の `isAllowed()`（exists ベース）・`seedAllowlist()`
- Produces: `inviteCodes/{code}` コレクション（データ形状 `{ groupId: string }`）。db 関数のシグネチャは全て不変: `createGroup(groupName, members, creatorUid, creatorEmail, customInviteCode?)` / `joinGroupByCode(inviteCode, uid, email)` / `updateInviteCode(groupId, newCode)`

- [ ] **Step 1: 失敗するテストを追加**

ファイル末尾に新しい describe を追加:

```typescript
describe('招待コードの逆引き（inviteCodes）', () => {
  it('createGroup が inviteCodes/{code} に逆引きドキュメントを作成する', async () => {
    const group = await createGroup('逆引きテスト', TEST_MEMBERS, USER_A.uid, USER_A.email, 'REV001');
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const snap = await ctx.firestore().collection('inviteCodes').doc('REV001').get();
      expect(snap.exists).toBe(true);
      expect(snap.data()?.groupId).toBe(group.id);
    });
  });

  it('使用中コードでの createGroup はエラーになる', async () => {
    await createGroup('先行', TEST_MEMBERS, USER_A.uid, USER_A.email, 'DUP001');
    await signInAs(USER_B);
    await expect(
      createGroup('後発', TEST_MEMBERS, USER_B.uid, USER_B.email, 'DUP001'),
    ).rejects.toThrow('この招待コードはすでに使われています');
  });

  it('存在しないコードでの joinGroupByCode はエラーになる', async () => {
    await expect(joinGroupByCode('NOPE99', USER_A.uid, USER_A.email)).rejects.toThrow(
      '招待コードが見つかりません',
    );
  });

  it('updateInviteCode で旧コードの逆引きが消え新コードの逆引きができる', async () => {
    const group = await createGroup('リネーム逆引き', TEST_MEMBERS, USER_A.uid, USER_A.email, 'REN001');
    await updateInviteCode(group.id, 'ren002');
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const oldSnap = await ctx.firestore().collection('inviteCodes').doc('REN001').get();
      const newSnap = await ctx.firestore().collection('inviteCodes').doc('REN002').get();
      expect(oldSnap.exists).toBe(false);
      expect(newSnap.exists).toBe(true);
      expect(newSnap.data()?.groupId).toBe(group.id);
    });
  });

  it('ルール: inviteCodes の list は拒否される', async () => {
    const aCtx = testEnv.authenticatedContext(USER_A.uid, { email: USER_A.email });
    await assertFails(aCtx.firestore().collection('inviteCodes').get());
  });

  it('ルール: 他人のグループへの逆引き作成（単独書き込み）は拒否される', async () => {
    const group = await createGroup('乗っ取り対象', TEST_MEMBERS, USER_A.uid, USER_A.email, 'VICTIM');
    const bCtx = testEnv.authenticatedContext(USER_B.uid, { email: USER_B.email });
    await assertFails(
      bCtx.firestore().collection('inviteCodes').doc('HACK01').set({ groupId: group.id }),
    );
  });

  it('ルール: 非メンバーは逆引きドキュメントを削除できない', async () => {
    await createGroup('削除防御', TEST_MEMBERS, USER_A.uid, USER_A.email, 'DELREV');
    const bCtx = testEnv.authenticatedContext(USER_B.uid, { email: USER_B.email });
    await assertFails(bCtx.firestore().collection('inviteCodes').doc('DELREV').delete());
  });
});
```

- [ ] **Step 2: テストを実行して失敗を確認（RED）**

Run: `npm run test:emulators`
Expected: 「createGroup が inviteCodes に…」「リネームで逆引きが…」等が FAIL（旧実装は inviteCodes を書かない）。「list 拒否」「単独作成拒否」「削除拒否」は match 未定義の default deny で PASS しうる（記録の上で進めてよい）。

- [ ] **Step 3: firestore.rules に inviteCodes ブロックを追加**

`match /allowlist/{email} { ... }` ブロックの直後に挿入:

```
    // 招待コード逆引き: コードを知っている人だけが groupId を解決できる（列挙は不可）
    match /inviteCodes/{code} {
      allow get: if isAllowed();
      allow list: if false;
      // 作成: 同一バッチ書き込みで対象グループのメンバーになっている本人のみ
      allow create: if isAllowed()
        && request.resource.data.keys().hasOnly(['groupId'])
        && request.auth.uid in getAfter(/databases/$(database)/documents/groups/$(request.resource.data.groupId)).data.memberUids;
      // 削除: そのコードが指すグループの現メンバーのみ（リネーム時の旧コード掃除）
      allow delete: if isAllowed()
        && request.auth.uid in get(/databases/$(database)/documents/groups/$(resource.data.groupId)).data.memberUids;
      allow update: if false;
    }
```

- [ ] **Step 4: db.ts の import に writeBatch / arrayUnion を追加**

1〜5行目の import を:

```typescript
import {
  collection, doc, addDoc, setDoc, getDoc, getDocs, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, where, serverTimestamp, arrayRemove, arrayUnion,
  writeBatch, Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
```

- [ ] **Step 5: createGroup を新実装に置き換え（db.ts:15-37）**

```typescript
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
```

- [ ] **Step 6: joinGroupByCode を新実装に置き換え（db.ts:39-59）**

```typescript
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
```

- [ ] **Step 7: updateInviteCode を新実装に置き換え（db.ts:61-71）**

```typescript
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
```

- [ ] **Step 8: 既存テスト1本の前提データを補正**

`他グループが使用中のコードへの変更は reject される` テスト（「招待コードのリネーム」describe 内）: ルール無効化でグループ B を直接作っている箇所に、逆引きドキュメントの投入を1行追加する。`withSecurityRulesDisabled` ブロック内の `await ref.set({ ... inviteCode: 'TAKEN1', ... });` の直後に:

```typescript
      await ctx.firestore().collection('inviteCodes').doc('TAKEN1').set({ groupId: ref.id });
```

（新実装の重複チェックは inviteCodes の存在を見るため。他の rules-disabled でグループを直接作るテストはコードでの参加・リネームをしないので補正不要）

- [ ] **Step 9: テストを実行して green を確認（GREEN）**

Run: `npm run test:emulators`
Expected: 全 PASS（既存＋新規7本）。特に既存の「joinGroupByCode で新メンバー本人が参加できる」「別グループ所属中の joinGroupByCode は拒否される」「参加済みグループへの joinGroupByCode はそのまま Group を返す」「updateInviteCode で…大文字に正規化される」が新実装のまま通ることを確認。

- [ ] **Step 10: Commit**

```bash
git add firestore.rules src/lib/db.ts src/lib/db.test.ts
git commit -m "feat: 招待コードを逆引きコレクションに移行し一意性を構造保証に" -m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 3: groups の read をメンバー限定化

**Files:**
- Modify: `firestore.rules`（groups の read 1行のみ）
- Test: `src/lib/db.test.ts`

**Interfaces:**
- Consumes: Task 1-2 の全ルール・実装
- Produces: groups の read ルール `isAllowed() && request.auth.uid in resource.data.memberUids`

- [ ] **Step 1: 失敗するテストを追加**

ファイル末尾に新しい describe を追加:

```typescript
describe('groups の read はメンバー限定', () => {
  it('許可ユーザーでも非メンバーのグループは get できない', async () => {
    const group = await createGroup('秘匿テスト', TEST_MEMBERS, USER_A.uid, USER_A.email, 'SECRET');
    const bCtx = testEnv.authenticatedContext(USER_B.uid, { email: USER_B.email });
    await assertFails(bCtx.firestore().collection('groups').doc(group.id).get());
  });

  it('非メンバーの findUserGroup に他人のグループは返らない', async () => {
    await createGroup('Aだけのグループ', TEST_MEMBERS, USER_A.uid, USER_A.email, 'ONLYA1');
    await signInAs(USER_B);
    const found = await findUserGroup(USER_B.uid);
    expect(found).toBeNull();
  });

  it('メンバー本人は自分のグループを get できる', async () => {
    const group = await createGroup('自分のグループ', TEST_MEMBERS, USER_A.uid, USER_A.email, 'MYOWN1');
    const aCtx = testEnv.authenticatedContext(USER_A.uid, { email: USER_A.email });
    await assertSucceeds(aCtx.firestore().collection('groups').doc(group.id).get());
  });
});
```

- [ ] **Step 2: テストを実行して失敗を確認（RED）**

Run: `npm run test:emulators`
Expected: 「非メンバーのグループは get できない」が FAIL（現行ルールは isAllowed() 全員 read 可のため get が成功してしまう）。他2本は PASS しうる。

- [ ] **Step 3: firestore.rules の groups read を1行変更**

```
      allow read:   if isAllowed();
```

を次に置き換え:

```
      // 自分がメンバーのグループのみ読める（memberUids の array-contains クエリはこの条件を証明可能に満たす）
      allow read:   if isAllowed() && request.auth.uid in resource.data.memberUids;
```

- [ ] **Step 4: テストを実行して green を確認（GREEN）**

Run: `npm run test:emulators`
Expected: 全 PASS。特に既存の `findUserGroup` 系（array-contains クエリ）・`listenToParties` 系（メンバーとしての購読）・join フロー全体が新 read ルールでも通ることを確認。

- [ ] **Step 5: Commit**

```bash
git add firestore.rules src/lib/db.test.ts
git commit -m "fix: groupsのreadをメンバー限定にし招待コード・メールの秘匿性を確保" -m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 4: 移行手順書＋最終検証

**Files:**
- Create: `docs/migration-2026-07-03.md`

**Interfaces:**
- Consumes: Task 1-3 の全変更（手順書の対象）
- Produces: オーナーがコンソール作業に使う手順書

- [ ] **Step 1: docs/migration-2026-07-03.md を作成**

```markdown
# 本番移行手順（2026-07-03 セキュリティ強化）

対象: Firebase プロジェクト `drunk-manage`。所要 約10分。
**順序厳守**（1→2→3→4→5）。手順1が終わるまで 2 以降に進まないこと。

## 1. オーナー: コンソールで新ドキュメントを作成

[Firebase コンソール](https://console.firebase.google.com/project/drunk-manage/firestore) → Firestore Database → データ タブ。

### 1-a. allowlist コレクション（メンバー5人分）

「コレクションを開始」→ コレクション ID: `allowlist`

各メンバーについてドキュメントを作成:
- **ドキュメント ID**: メールアドレスを**すべて小文字**にしたもの（例: `hiromi090707@gmail.com`）。
  Google アカウントのメールと完全一致させること（ドットもそのまま）
- **フィールド**: `addedAt`（string）= `2026-07-03`

5人分繰り返す。

### 1-b. inviteCodes コレクション（既存グループの逆引き）

1. まず `groups` コレクションを開き、既存グループのドキュメントを選択。
   **ドキュメント ID**（ランダム文字列）をコピーし、フィールド `inviteCode` の値（大文字コード）を控える
2. 「コレクションを開始」→ コレクション ID: `inviteCodes`
3. ドキュメントを作成:
   - **ドキュメント ID**: 控えた招待コード（**大文字のまま**）
   - **フィールド**: `groupId`（string）= コピーしたグループのドキュメント ID

グループが複数ある場合は各グループについて繰り返す。

## 2. Claude: ルールをデプロイ

```bash
cd ~/drunk && npx firebase deploy --only firestore:rules
```

## 3. Claude: main を push（GitHub Pages 自動デプロイ）

手順2の直後に連続実行する（この間の数分、旧クライアントの新規ログイン・参加・
コード変更が失敗する。使用中のメンバーには影響なし。夜間実施を推奨）。

## 4. オーナー: 動作確認

- ログインできる（allowlist 判定）
- ホームに招待コードが表示される
- 招待コードの変更ができる（inviteCodes のリネームが通る）
- 可能なら別アカウントで招待コード参加

## 5. オーナー: 旧ドキュメントの削除

動作確認後、コンソールで `config/allowedUsers` ドキュメントを削除する
（config コレクションごと消えてよい）。

## ロールバック

- ルール: `git show 929dcfc:firestore.rules > firestore.rules && npx firebase deploy --only firestore:rules`
- クライアント: 該当コミットを revert して push
- 手順5を実施するまで旧データは残っているため、完全に元へ戻せる

## トラブルシューティング

- **ログインで「許可されていません」**: allowlist の ドキュメント ID が
  小文字メールと完全一致しているか確認（大文字・空白混入が典型）
- **招待コードの変更が失敗する**: そのグループの `inviteCodes/{旧コード}` doc が
  存在するか確認（1-b の漏れ。作成すれば直る）
```

- [ ] **Step 2: 最終検証（3点セット）**

Run: `npm run test:unit`
Expected: 全 PASS（純関数は無影響）

Run: `npm run test:emulators`
Expected: 全 PASS

Run: `npm run build`
Expected: エラーなし

- [ ] **Step 3: Commit**

```bash
git add docs/migration-2026-07-03.md
git commit -m "docs: セキュリティ強化の本番移行手順書を追加" -m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

- [ ] **Step 4: オーナーへの報告（push はしない）**

コントローラーがオーナーに報告する: 全コミット一覧・移行手順書の場所・「push とルールデプロイは移行手順（コンソール作業完了後）の中で実施する」こと。
