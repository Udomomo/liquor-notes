# 技術仕様書

## 1. テクノロジースタック

### フロントエンド
| 技術 | 用途 |
|------|------|
| React | UIライブラリ |
| TanStack Router | ルーティング（ファイルベース） |
| Vite | ビルド・開発サーバー |
| TypeScript | 言語 |
| CSS Modules | スタイリング |

### バックエンド
| 技術 | 用途 |
|------|------|
| Hono | APIエンドポイント（Vercel Functions 上で動作） |
| Supabase Auth | 認証（メール+パスワード） |
| Supabase Database | データベース（PostgreSQL） |
| Supabase Storage | 画像ストレージ |

### インフラ
| 技術 | 用途 |
|------|------|
| Vercel | ホスティング（静的配信 + Vercel Functions）・デプロイ |
| Supabase | BaaS（DB・認証・ストレージ） |

## 2. システム構成図

```mermaid
graph TB
    subgraph Client
        Browser[モバイルブラウザ / PCブラウザ]
    end

    subgraph Vercel
        SPA[静的ファイル<br/>Vite + React + TanStack Router]
        API[Vercel Functions<br/>Hono]
    end

    subgraph Supabase
        Auth[Supabase Auth]
        DB[(PostgreSQL)]
        Storage[(Supabase Storage<br/>画像ファイル)]
    end

    Browser -->|/api 以外| SPA
    Browser -->|/api/*| API
    Browser -->|ログイン・ログアウト| Auth
    Browser -->|署名付きURLで画像を取得| Storage
    API -->|ログイン確認| Auth
    API --> DB
    API --> Storage
```

### リクエストフロー
1. ブラウザが Vercel から静的ファイルを取得し、画面を表示（`/api` 以外のパスには `index.html` を返す）
2. ログイン・ログアウトは、ブラウザから Supabase Auth を直接呼び出す
3. `/api/*` へのリクエストは、Vercel Functions 上の Hono が処理
4. Hono のミドルウェアが Supabase Auth でセッションを検証
5. Supabase Database（PostgreSQL）でデータ操作
6. Supabase Storage に画像を保存し、取得用の署名付きURLを発行
7. ブラウザが署名付きURLで Supabase Storage から画像を取得

`/api/*` と `index.html` の振り分けは `vercel.json` の rewrite で行う。Next.js からこの構成に移行した経緯は `adr/01-migration-from-nextjs.md` を参照。

## 3. 開発ツールと手法

### パッケージマネージャー
- **pnpm**

### 静的チェック
| ツール | 用途 |
|--------|------|
| TypeScript（`pnpm exec tsc --noEmit`） | 型チェック |
| `pnpm check:api` | Vercel Functions で API を読み込めることの確認 |

どちらもプルリクエストの GitHub Actions で実行する。リンターとフォーマッターは導入していない。

### ORM
| ツール | 用途 |
|--------|------|
| Supabase Client (@supabase/supabase-js) | DB操作・認証・ストレージアクセス |

### 画像処理
| ツール | 用途 |
|--------|------|
| sharp | サーバーサイドでの画像リサイズ・webp サムネイル生成 |

### 開発・動作確認環境
| 環境 | 用途 |
|--------|------|
| devcontainer | ローカルでの開発 |
| Claude Code のクラウドセッション | クラウドでの開発・動作確認 |

どちらの環境でも、Supabase CLI で起動したローカル用の Supabase に接続する。stg・本番の Supabase には接続しない。経緯は `adr/02-cloud-session-environment.md` を参照。

### テスト
| ツール | 用途 | 状況 |
|--------|------|------|
| Vitest + React Testing Library | 統合テスト | 導入済み |
| MSW | 統合テストでの Supabase への通信の mock | 導入済み |
| Vitest | ユニットテスト | 将来的に導入 |
| Playwright | E2Eテスト | 将来的に導入 |

## 4. 技術的制約と要件

### 認証
- Supabase Auth のメール+パスワード認証を使用
- サインアップはSupabase管理画面またはシードスクリプトで行い、アプリ上にサインアップ導線は設けない
- セッション管理は Supabase Auth のトークンベース認証を利用し、`@supabase/ssr` でセッションを cookie に保存する
- 画面側は、認証が必要な画面の親ルート（`src/routes/_auth.tsx`）の `beforeLoad` でセッションの有無を確認し、なければログイン画面にリダイレクトする
- 画面側の確認は表示を切り替えるためのもので、認証の検証は API 側のミドルウェア（`src/server/auth.ts` の `requireAuth`）で行う。未認証の場合は 401 を返す

### 画像処理
- アップロード対応形式: JPEG, PNG
- 元画像は変換せず、そのまま Supabase Storage の `liquor-notes` バケットに保存
- サムネイルは sharp で 80×80 の webp 形式に変換し、`liquor-notes-thumbnail` バケットに保存（元画像とは別バケット）
- Supabase Storage のアクセスポリシーで認証済みユーザーのみ画像にアクセス可能

### 環境変数
| 変数名 | 説明 |
|--------|------|
| NEXT_PUBLIC_SUPABASE_URL | Supabase プロジェクトURL |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Supabase 匿名キー |

- 画面側は `import.meta.env`、API 側は `process.env` から読み取る
- `NEXT_PUBLIC_` は Next.js を使っていたときの名前を引き継いだもの。Vite が画面側に公開するのは `VITE_` で始まる変数だけなので、`vite.config.mts` の `envPrefix` に `NEXT_PUBLIC_` を加えている

## 5. パフォーマンス要件

| 項目 | 目標値 |
|------|--------|
| 一覧画面の初回表示 | 1秒以内 |
| 画像アップロード（5MB以下） | 5秒以内 |
| サムネイル生成 | アップロード処理に含む |

### 最適化方針
- 一覧では元画像ではなく、アップロード時に生成したサムネイルを表示する
- 画面ごとにコードを分割し、表示に必要な分だけを読み込む（TanStack Router の `autoCodeSplitting`）
- Supabase Storage からの画像配信（CDN経由）
