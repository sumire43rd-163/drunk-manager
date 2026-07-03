# 本番移行手順（2026-07-03 セキュリティ強化）

対象: Firebase プロジェクト `drunk-manage`。所要 約10分。
**順序厳守**（1→2→3→4→5）。手順1が終わるまで 2 以降に進まないこと。

## 1. オーナー: コンソールで新ドキュメントを作成

[Firebase コンソール](https://console.firebase.google.com/project/drunk-manage/firestore) → Firestore Database → データ タブ。

### 1-a. allowlist コレクション（メンバー全員分）

「コレクションを開始」→ コレクション ID: `allowlist`

各メンバーについてドキュメントを作成:
- **ドキュメント ID**: メールアドレスを**すべて小文字**にしたもの（例: `hiromi090707@gmail.com`）。
  Google アカウントのメールと完全一致させること（ドットもそのまま）
- **フィールド**: `addedAt`（string）= `2026-07-03`

メンバー全員分繰り返す。

手順1が完了したら、Claude に「移行手順1が完了した」と伝えれば手順2〜3を連続実行します。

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
