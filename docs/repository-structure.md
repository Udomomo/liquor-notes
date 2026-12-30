# リポジトリ構造定義書

## ディレクトリ構成

```
liquor-notes/
├── .devcontainer/              # devcontainer の設定
├── .github/                    # GitHub設定
│   ├── workflows/              # GitHub Actions
│   └── dependabot.yml          # 依存パッケージの更新設定
├── adr/                        # 設計判断の記録（ADR）
├── api/
│   └── index.ts                # Vercel Functions の受け口（src/server/app.ts を呼び出す）
├── docs/                       # 永続的ドキュメント
├── src/
│   ├── routes/                 # 画面（TanStack Router のファイルベースルーティング）
│   │   ├── __root.tsx          # ルートレイアウト
│   │   ├── login.tsx           # ログイン画面（/login）
│   │   ├── login.module.css
│   │   ├── _auth.tsx           # 認証が必要な画面の親ルート（未認証リダイレクト）
│   │   └── _auth/
│   │       ├── index.tsx       # 記録一覧画面（/）
│   │       ├── index.module.css
│   │       └── drinks/
│   │           ├── new.tsx     # 記録作成画面（/drinks/new）
│   │           ├── new.module.css
│   │           ├── $id.edit.tsx # 記録編集画面（/drinks/:id/edit）
│   │           └── $id.edit.module.css
│   ├── server/                 # API（Hono）
│   │   ├── app.ts              # Hono アプリ本体（/api 以下のルートをまとめる）
│   │   ├── auth.ts             # 認証ミドルウェア（未認証なら401を返す）
│   │   ├── drinks.ts           # /api/drinks 以下のエンドポイント
│   │   ├── supabase.ts         # サーバー用Supabaseクライアント
│   │   ├── toDrink.ts          # DBの行からAPIのレスポンスへの変換
│   │   └── upload-image.ts     # 画像のアップロード・サムネイル生成
│   ├── components/             # 共通UIコンポーネント
│   │   ├── Header/
│   │   │   ├── Header.tsx
│   │   │   └── Header.module.css
│   │   ├── DrinkCard/
│   │   │   ├── DrinkCard.tsx
│   │   │   └── DrinkCard.module.css
│   │   ├── RatingInput/
│   │   │   ├── RatingInput.tsx
│   │   │   └── RatingInput.module.css
│   │   ├── RatingDisplay/
│   │   │   ├── RatingDisplay.tsx
│   │   │   └── RatingDisplay.module.css
│   │   ├── ImageUploader/
│   │   │   ├── ImageUploader.tsx
│   │   │   └── ImageUploader.module.css
│   │   ├── ImageOverlay/
│   │   │   ├── ImageOverlay.tsx
│   │   │   └── ImageOverlay.module.css
│   │   ├── SearchBar/
│   │   │   ├── SearchBar.tsx
│   │   │   └── SearchBar.module.css
│   │   ├── RatingFilter/
│   │   │   ├── RatingFilter.tsx
│   │   │   └── RatingFilter.module.css
│   │   ├── ConfirmDialog/
│   │   │   ├── ConfirmDialog.tsx
│   │   │   └── ConfirmDialog.module.css
│   │   └── Toast/
│   │       ├── Toast.tsx
│   │       └── Toast.module.css
│   ├── lib/                    # ユーティリティ・設定
│   │   └── supabase-browser.ts # ブラウザ用Supabaseクライアント
│   ├── types/                  # 型定義
│   │   └── index.ts            # Drink 等の型
│   ├── globals.css             # グローバルスタイル
│   ├── main.tsx                # フロントエンドの起点（ルーターの作成と描画）
│   ├── routeTree.gen.ts        # ルート定義（自動生成。手で編集しない）
│   └── vite-env.d.ts           # Vite の型定義の読み込み
├── scripts/                    # 開発用スクリプト
│   └── dev-up.sh               # 動作確認環境の起動
├── supabase/                   # Supabase設定
│   ├── config.toml             # Supabase CLI の設定
│   ├── migrations/             # DBマイグレーション
│   └── seed.sql                # 初期ユーザー作成用シード
├── tests/
│   └── integration/            # 統合テスト（support/ は mock などの補助コード）
├── .env.local                  # 環境変数（Git管理外）
├── .env.local.example          # 環境変数テンプレート
├── .gitignore
├── .node-version               # Node.js のバージョン
├── CLAUDE.md
├── README.md
├── index.html                  # 画面の HTML（タイトルなどの metadata もここに書く）
├── mise.toml                   # pnpm のバージョン
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml         # pnpm の設定
├── tsconfig.json
├── vercel.json                 # Vercel の設定（/api と画面の振り分け）
├── vite.config.mts             # Vite の設定（開発サーバーで API も動かす）
└── vitest.config.mts
```

## ディレクトリの役割

| ディレクトリ | 役割 |
|-------------|------|
| `api/` | Vercel Functions の受け口。処理は書かず、`src/server/` の Hono アプリを呼び出すだけにする |
| `src/routes/` | 画面のルート定義とページコンポーネント |
| `src/routes/_auth/` | 認証必須の画面（一覧・作成・編集）。`_auth` は URL に含まれない |
| `src/server/` | Hono で実装した API（REST APIエンドポイント、認証、画像処理） |
| `src/components/` | 再利用可能なUIコンポーネント |
| `src/lib/` | ブラウザ用Supabaseクライアントなど、画面側のユーティリティ |
| `src/types/` | TypeScript型定義 |
| `supabase/` | マイグレーション、シードデータ |
| `scripts/` | 開発用スクリプト（動作確認環境の起動） |
| `tests/` | 統合テスト |
| `docs/` | 永続的な設計ドキュメント |
| `adr/` | 設計判断の記録（ADR） |

## ファイル配置ルール

### コンポーネント
- 1コンポーネント = 1ディレクトリ（`ComponentName/ComponentName.tsx` + `ComponentName.module.css`）

### 画面
- `src/routes/` に、URL に対応するファイル名で配置する（例: `/drinks/:id/edit` → `_auth/drinks/$id.edit.tsx`）
- 認証が必要な画面は `src/routes/_auth/` 以下に配置する
- ページ固有のスタイルは、ルートファイルと同じ名前の `.module.css` として同階層に配置する（例: `new.tsx` と `new.module.css`）
- `src/routeTree.gen.ts` は `pnpm dev` や `pnpm build` の実行時に自動で更新される。手で編集せず、Git にはコミットする

### API
- `src/server/` に、RESTリソースごとに1ファイルで配置し、関連するエンドポイントをまとめる（例: `drinks.ts` に `/api/drinks` 以下のすべて）
- 追加したリソースは `src/server/app.ts` に登録する
- 認証が必要なエンドポイントには `requireAuth` を付ける

### スタイル
- グローバルスタイルは `src/globals.css`
- コンポーネント固有のスタイルは CSS Modules（`.module.css`）

### 環境変数
- `.env.local` は Git 管理外（`.gitignore` に含める）
- `.env.local.example` にキー名のみ記載しテンプレートとして管理
