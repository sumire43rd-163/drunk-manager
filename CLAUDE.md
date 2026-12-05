# drunk-manager

友人グループ向け飲み会管理PWA。ドリンクカウント・割り勘計算・履歴管理。

## 技術スタック

| 項目 | 内容 |
|------|------|
| フレームワーク | React 19 + TypeScript + Vite 8 |
| スタイリング | Tailwind CSS v4（`@tailwindcss/vite` プラグイン） |
| バックエンド | Firebase Auth（Google OAuth）+ Firestore |
| デプロイ | GitHub Pages（`git push origin main` → Actions 自動デプロイ） |

## 主要ファイル

```
src/
├── constants.ts        # FIXED_MEMBERS・DRINK_TYPES・SPLIT_ROLES
├── types/index.ts      # 全TypeScript型定義
├── index.css           # CSS変数 + @layer components（テーマ: JACKPOT ROYALE）
├── context/
│   └── AppContext.tsx  # グローバル状態（useReducer）。editingExistingPartyフラグあり
├── lib/
│   ├── db.ts           # Firestoreの全操作（**ステートレス。groupId は全関数の第一引数**）
│   ├── highlights.ts   # 順位・今夜の王・前回の戦績（純粋関数）
│   └── titles.ts       # 番付7称号とカルテ（トレカ）の集計。設計は docs/superpowers/specs/2026-11-29-titles-karte-design.md
└── views/
    ├── HomeView.tsx
    ├── PartyView/      # MembersTab・SplitTab・SummaryTab
    └── StatsView/      # DayStats・MonthStats・YearStats・AllStats
```

## メンバー構成

初期メンバーは `FIXED_MEMBERS`（グループ未設定時のフォールバック）。**名簿はグループごとに動的管理**（`roster.ts`・`MemberManageView`。追加・改名・ソフト削除に対応）

## 重要な既知事項（ハマりポイント）

### CSS
- Tailwind v4 では `@utility` 構文はブラウザで解釈されない
- カスタムクラスは必ず `@layer components { .class { ... } }` で定義する

### タッチイベント（Android）
- ドリンクボタンは `onTouchStart/onTouchEnd` に `e.preventDefault()` 必須
- ないと Android Chrome がタッチ後にマウスイベントも発火させ2重カウントになる

### 編集モードの判定
- `isEditing` は `historyData.some(...)` ではなく `editingExistingParty` フラグで判定
- 新規パーティ作成直後にFirestoreリスナーがhistoryDataを更新するため、historyData方式は誤動作する
- 編集中は杯数タップを即時書き込みせず（`updateMemberDrinks` を呼ばない）、`listenToParty` も購読しない。書くのは「変更を保存」の `saveParty` だけ（「やめておく」で元に戻すため）

### stale closure（PartyView）
- `listenToParty` のコールバック内では `partyStateRef.current` を使う
- `partyState` を直接使うとエリア・店名入力がリセットされる

### 同時編集（リアルタイム）
- party の `members` は Firestore 上ではマップ `Record<id, Member>` で保存（部分更新のため）。`Party` 型は `Member[]` 配列のまま。変換は `db.ts` の境界（保存=`membersToMap`／読取=`membersToArray`）に閉じ込める
- ドリンク更新は `updateMemberDrinks` で `members.<id>` だけを部分更新（他メンバーと衝突しない）。`members` 配列全体を上書きする書き込みパスを足さないこと（マップ形状が壊れ部分更新が崩れる）
- 購読マージは `mergeMembers` で「他メンバーの変化分だけ」取り込む（自分の入力中カウントを巻き戻さない）
- 「飲み会スタート」は endTime 無しの進行中 party があれば合流（`findActiveParty`）。cold-load 直後は `historyData` 未取得で重複作成されうる小さな窓がある（許容済み）
- 純粋関数テストは `npm run test:unit`（emulator 不要）、Firestore 込みは `npm run test:emulators`
- **db.ts はステートレス**。`activeGroupId` のような隠れ状態は持たない。groupId は全関数の第一引数で、呼び出し元は `state.groupInfo.id` を渡す
- **履歴リスナーの所有者は App.tsx の useEffect（キー: groupId）だけ**。ビューで `listenToParties` を呼ばない。`SET_GROUP` を dispatch すれば購読は自動で開始・切替・解除される
- リスナーの onError は「所属失効」として扱い groupSetup へ回復する。退出は「Firestore 更新成功 → state 破棄」の順（逆にすると退出失敗時に取り残される）

## 環境変数

```
# .env.local（gitignore済み・ローカル専用）
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID
VITE_FIREBASE_APP_ID
```

本番はGitHub Secretsで管理。`.env.local` にAPIキーを書いてもgit管理されない。

## デザイン

- テーマ: **JACKPOT ROYALE**（紫〜マゼンタのステージ × 金クローム × ピンクネオン。マーキー電球・回転する後光・宝石色）。地 `#12021a`、金 `--accent-gradient`・クローム文字 `--chrome-gradient`、ネオン `--neon #ff3da6`
- ドリンクの宝石色は `--gem-beer/highball/sour/other` に一元化。色だけで種類を伝えない（番付には凡例 `DrinkLegend` を必ず出す）
- フォント: ロゴ `Cinzel Decorative`（`--font-logo`）/ 数字 `Cinzel`（`--font-num`）/ 見出し `Kaisei Decol`（`--font-display`）/ 本文 `Zen Kaku Gothic New`（`--font-family`）
  - Kaisei Decol は長音「ー」を波線で描き「メンバ〜」と誤字に見えるため、`ー` だけ `Choon`（`src/assets/choon.woff2`＝Zen Kaku の1文字サブセット）で上書きしている。`--font-display` 先頭の `'Choon'` を外さないこと
- **タイトルロゴは英字 "Drunk" 固定**（和文ロゴ化しない）。`BrandLogo`（`logo-3d` クロームロゴ＋任意で王冠＋`logo-sub` リボン）に集約
- 共通クラス（`src/index.css` の `@layer components`）: `glass`/`panel-gold`/`panel-neon`（パネル）・`btn`/`btn-primary`/`btn-pink`/`btn-danger`（ボタン）・`btn-3d`/`btn-3d-dark`（ヒーローCTA）・`chrome`/`num`/`disp`（文字）・`party-tabs`（タブ）・`seat`/`drink-btn`/`gem-*`（杯数）・`medal-*`・`seg`（支払いの割合）・`dialog`（確認）・`rays`（後光）。**カスタムクラスは必ず `@layer components`**（Tailwind v4）
- 確認は端末標準の `confirm()` ではなく `ConfirmDialog` を使う（宴を締める・記録を消す・クラブを抜ける・ログアウト・名簿から外す）。背景タップでは閉じない
- 文言は世界観に合わせて書き換え済み（宴をはじめる／宴の最中／杯数・お会計・名場面タブ／栄光の記録／招待状の合言葉 など）
- 栄光の記録の各タブ先頭は `components/PeriodHero.tsx`（金パネル＋見出し＋表彰台＋回数｜金額）で全期間共通。期間ごとの称号とカルテは `components/Honors.tsx`（＋`KarteModal.tsx`）。1杯ごとの時刻は `Member.drinkLog`（履歴の後追い編集では記録しない）
- 栄光の記録の追加パネル: 王座の系譜（月ごとの称号の連続在位、`lib/reign.ts`＋`ReignPanel`・全期間）／名店番付（`lib/stores.ts`＋`StoreRanking`・年別と全期間。店名＋エリアで1店、店名空は除外）／宴のリプレイ（`lib/replay.ts`＋`ReplayChart`・名場面タブと履歴カード。`drinkLog` が無い回は出さない）／実績バッジ（`lib/badges.ts`・カルテ下部。期間に関係なく生涯で数える）
- 順位・王冠は `lib/highlights.ts`（メガ＝2杯の `cupsShown` で順位、同数は同順位、単独首位のみ王）。杯数タブは席順固定のまま（タップ中にボタン位置を動かさない）
- **データの無いUIは出さない**: ログインユーザー↔メンバーの紐付けが未実装のため「自分の席」ハイライトはしない。プレゼンス未実装のため人数は出さず「LIVE 同期中」とだけ表示する
- `prefers-reduced-motion` では装飾アニメーション（電球・後光・掲示板・光の走り）を止める
- デザイン参照: Claude の Design キャンバス「Drunk リデザイン」の「提案版（全画面）」ページ。`design-preview/arcade.html` は旧テーマの静的モック（参照しない）

## ワークフロー

```bash
npm run dev        # ローカル開発サーバー
npm run build      # ビルド確認（push前に必ず実行）
git push origin main  # デプロイ（GitHub Actions が自動でGitHub Pagesに反映）
```

**push前は必ず `npm run build` でエラーなしを確認すること。**
