# セキュリティ強化: allowlist 個別化＋招待コード逆引き 設計

作成日: 2026-07-03

## 背景・目的

設計レビュー（2026-07-02、秘書室ノート）の【高】のうち未対応だった2件を解消する。

1. **allowedUsers のメール露出**: `config/allowedUsers` が `isAuthenticated()` で read 可のため、任意の Google アカウント保持者が SDK 直叩きで許可リスト全員のメールアドレスを取得できる
2. **招待コードの秘匿性**: groups が `isAllowed()` 全員に read 許可されており、許可ユーザーなら全グループの `inviteCode`・`memberEmails`・名簿を読める。招待コードを知らなくても読んで参加できるため、許可リスト内ではコードが秘密として機能しない

根本原因はどちらも「クライアントがコレクション全体を読む前提の設計」（ログイン確認＝リスト全読、コード解決＝groups 全検索）。**「自分に関係する1ドキュメントだけを get する」構造に変える**ことで、ルールの読み取り許可を最小化する。

## 確定した方針

| 論点 | 決定 |
|------|------|
| 許可リスト | `allowlist/{email}`（小文字メールを doc ID）に分割。自分のドキュメントの get のみ許可、list/write 禁止 |
| ルールの isAllowed() | `exists(/allowlist/$(request.auth.token.email.lower()))` に変更（コストは現行の get() と同等） |
| 招待コード解決 | 逆引き `inviteCodes/{code} → { groupId }` を新設。get のみ許可（list 禁止＝列挙不可） |
| コードの一意性 | doc ID の構造保証に移行（クエリベースの check-then-write を廃止 → TOCTOU も解消） |
| inviteCodes の作成権限 | `getAfter` で「同一バッチでそのグループのメンバーになっている本人」のみ。削除は現メンバーのみ。update 禁止 |
| groups の read | `isAllowed() && request.auth.uid in resource.data.memberUids`（メンバー限定。array-contains クエリは条件を証明可能に満たすため findUserGroup はそのまま動く） |
| groups の create/update/delete・parties | **一切変更なし**（joinsSelf / leavesSelf / editsSettings / editsRoster は現行のまま） |
| group doc の inviteCode フィールド | 表示用に維持（HomeView の表示・変更 UI は無変更） |
| UI | 一切変更なし（auth.ts と db.ts の内部実装のみ） |
| 本番移行 | ルールデプロイは Claude が CLI で実行。新ドキュメント作成（allowlist 5件＋inviteCodes 1件）と旧 doc 削除はオーナーがコンソールで手順書に従い実施 |

### 採用しなかった案

- **メールのハッシュ化保存**: ルール言語でのハッシュ計算が絡み複雑化する割に、個別 doc + get-only で「他人のメールは読めない」が既に達成されるため過剰
- **groups の公開メタ／非公開サブコレクション分割**: 構造変更が大きく、コードの列挙可能性が残る
- **Cloud Functions（join API・Custom Claims）**: インフラ追加。AI撤去スペック（2026-06-12）で Workers 案を却下したのと同じ理由
- **アプリによる自己移行（二段階デプロイ）**: コンソール作業は不要になるが、全員が1度ログインするまで旧ルールが残る。6ドキュメント程度の手作業の方が確実で速い

## 1. firestore.rules の新形

**追加: allowlist**

```
match /allowlist/{email} {
  allow get: if isAuthenticated() && request.auth.token.email.lower() == email;
  allow list: if false;
  allow write: if false;
}
```

**変更: isAllowed()**

```
function isAllowed() {
  return isAuthenticated() &&
    exists(/databases/$(database)/documents/allowlist/$(request.auth.token.email.lower()));
}
```

**追加: inviteCodes**

```
match /inviteCodes/{code} {
  allow get: if isAllowed();
  allow list: if false;
  allow create: if isAllowed()
    && request.resource.data.keys().hasOnly(['groupId'])
    && request.auth.uid in getAfter(/databases/$(database)/documents/groups/$(request.resource.data.groupId)).data.memberUids;
  allow delete: if isAllowed()
    && request.auth.uid in get(/databases/$(database)/documents/groups/$(resource.data.groupId)).data.memberUids;
  allow update: if false;
}
```

**変更: groups の read（この1行のみ。create/update/delete/parties は現行維持）**

```
allow read: if isAllowed() && request.auth.uid in resource.data.memberUids;
```

**削除: `match /config/allowedUsers` ブロック**（doc 自体はオーナーが移行完了後にコンソールで削除）

## 2. クライアント変更

**auth.ts — isUserAllowed（シグネチャ不変 → App.tsx 無変更）**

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

**db.ts — 3関数（`writeBatch`・`arrayUnion` を import 追加）**

- `createGroup`: 旧クエリベースの重複チェックを廃止。①`getDoc(inviteCodes/{code})` 存在チェック（重複ならユーザー向けエラー）→ ②1バッチで `groups/{new}` set ＋ `inviteCodes/{code} = { groupId }` set。①②間の競合はバッチの create がルールで拒否するため二重登録は構造的に不可能（拒否時も「すでに使われています」エラーにマップする）
- `joinGroupByCode`: ①`getDoc(inviteCodes/{code})` → 無ければ「招待コードが見つかりません」 ②`findUserGroup(uid)` → 解決 groupId と同一なら参加済みとしてその Group を返す／別グループなら throw（現行の1人1グループ維持） ③`updateDoc(groups/{groupId}, { memberUids: arrayUnion(uid), memberEmails: arrayUnion(email) })`（メンバー化前は group を読めないため事前 read なし。arrayUnion の結果が joinsSelf を満たす） ④参加後に `getDoc` で Group を取得して返す
- `updateInviteCode`: ①自グループ doc から旧コード取得 ②`getDoc(inviteCodes/{新code})` 重複チェック ③1バッチで旧コード doc delete ＋ 新コード doc set ＋ `groups.inviteCode` update

`findUserGroup`・他の db 関数・全ビューは無変更。

## 3. 本番移行手順（順序厳守）

| 順 | 作業 | 担当 |
|---|------|------|
| 1 | 実装完了・エミュレーターテスト green | Claude |
| 2 | コンソールで作成: `allowlist/{小文字メール}`×5（フィールドは `addedAt: 日付文字列` 程度でよい。**doc ID の小文字化必須**）、`inviteCodes/{現在のコード}` に `{ groupId: "<既存グループの doc ID>" }`（コードは大文字のまま） | オーナー |
| 3 | `firebase deploy --only firestore:rules`（プロジェクト drunk-manage、CLI 認証済み確認済み） | Claude |
| 4 | main へ push → GitHub Pages 自動デプロイ | Claude（承認後） |
| 5 | 動作確認後、コンソールで `config/allowedUsers` を削除 | オーナー |

- 手順2の正確な手順書（クリック単位）は実装ブランチに `docs/migration-2026-07-03.md` として同梱する
- **移行ウィンドウ**: 手順3〜4の間の数分、旧クライアントでの新規ログイン・参加・コード変更が失敗する（使用中のメンバーは影響なし）。夜間など利用の少ない時間帯に3〜4を連続実行する
- ロールバック: 旧ルールの再デプロイ＋revert push のみ（データ形状の破壊的変更なし。旧 doc の削除は手順5まで行わないため完全に戻せる）

## 4. テスト

- 既存 `db.test.ts` のセットアップ（beforeAll/afterEach）を `config/allowedUsers` → `allowlist/{email}`×2 に変更。既存テストの大半はそのまま通る想定
- 新規ルール検証テスト（エミュレーター）:
  - allowlist: 自分の get 可／他人の get 拒否／list 拒否／write 拒否
  - groups: 許可ユーザーでも非メンバーのグループは get 拒否・list で他グループが返らない
  - inviteCodes: get 可／list 拒否／単独 create（バッチ外・非メンバー）拒否／非メンバーの delete 拒否
  - createGroup: 使用中コードでの作成がエラーになる（バッチ拒否経路）
  - joinGroupByCode: 新フロー e2e（コード解決→arrayUnion 参加→Group 返却）／存在しないコード／別グループ所属時 throw（既存テスト維持）
  - updateInviteCode: リネームで旧コード doc 消滅＋新コード doc 作成＋group.inviteCode 更新
- 完了条件: `npm run test:unit` → `npm run test:emulators` → `npm run build` 全通過
