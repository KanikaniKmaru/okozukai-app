# Changelog

## [1.1.1] - 2026-12-31
### Fixed
- iPhone（PWA）で入力画面の日付欄が枠からはみ出し、横スクロールが発生していたレイアウト不具合を修正（`overflow-x: hidden`、`minmax(0, ...)`、`input[type="date"]` の `-webkit-appearance: none` 対応）
- レシート解析で混雑エラーの出やすいモデル（`gemini-4-hydrogen`）を継承していた処理を見直し、`gemini-2.5-flash` → `gemini-2.5-flash-lite` → `gemini-2.0-flash` の順で自動切替（フォールバック）するよう変更（HTTP 503 / 429 / 404 時に0.5秒待機して次モデルを再試行）

### Changed
- レシート画像のクライアント側自動圧縮を軽量化（最大 `1024px / JPEG 0.78` → `800px / JPEG 0.7`）
- GAS API通信（`callGas`）に `AbortController` によるタイムアウト制御を追加（`ocr`: 35秒 / その他: 15秒）
- `ocr` APIのレスポンスに実際に使用したモデル名（`modelUsed`）を追加

## [1.1.0] - 2026-12-31
### Added
- 下部ナビゲーションを4ボタン構成にし、「レシート」ボタンを追加（カメラ撮影・写真ライブラリ両対応）
- 画像の自動圧縮＋GAS経由のGeminiレシート解析（`action: "ocr"`）および解析中ローディングオーバーレイを実装
- 解析結果（金額・カテゴリ・メモ・日付）を入力フォームへ自動反映し、確認後に「記録」するフローを追加

### Changed
- ホーム画面アイコン／ファビコン（`apple-touch-icon` / `icon`）をインラインSVGから画像ファイル参照（`icon.png` ※実ファイル名に合わせる）へ変更し、iPhoneホーム画面のカスタムアイコン表示に対応

### Fixed
- 入力タブのカテゴリ選択ボタンの再描画処理を修正（`arguments.callee` を廃止し `renderInputCategories()` へ変更）

## [1.0.0] - 2026-12-31
### Added
- ダークモード・立替カラー連動UIを備えたWebアプリ（`index.html`）を新規作成
- GASバックエンドAPI（`WebApi.gs`：`ping` / `list` / `add` / `update` / `delete`）を実装
- スプレッドシート `収支_v2` 自動作成・パスコード認証に対応
- 目標予算ゲージ、精算レポート・立替明細の1タップコピー機能を追加
