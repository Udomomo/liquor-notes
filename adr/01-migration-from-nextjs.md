# ADR 01: Next.js から Vite + React（TanStack Router）+ Hono への移行

- ステータス: 承認済み
- 日付: 2026-12-09

## 背景

liquor-notes はフロントエンド・バックエンドともに Next.js（App Router）で構築し、Vercel にデプロイしている。以下の理由から、Next.js をやめて構成を見直す。

- 今の liquor-notes の機能に対して Next.js はオーバースペックである。
- Next.js の利用経験がなく、構成を AI に任せてしまったため、全体を把握しにくい。

### 制約

- Supabase（Auth / Database / Storage）は引き続き利用する。
- 技術スタックを増やさないよう、フロントエンド・バックエンドとも TypeScript とする。
- Vercel のプレビュー環境（feature ブランチ → stg 用 Supabase）を整えたばかりなので、できれば維持したい。

### 現状の調査結果

- **React Server Components は実質使っていない。** すべてのページ（`src/app/(main)/page.tsx`、`drinks/new`、`drinks/[id]/edit`、`login`）が `'use client'` で、データは `useEffect` から `fetch('/api/...')` で取得している。サーバー側のコンポーネントは `src/app/layout.tsx` のみで、その内容は次の固定値だけである。Next.js はこれをビルド時に静的な HTML として書き出している。
  - `metadata`（`<title>` と `<meta name="description">`）
  - `<html lang="ja"><body>` の外枠
  - `globals.css` の読み込み
- つまり、構成としては「React の SPA + REST API」であり、Next.js は薄い入れ物として使われているにすぎない。
- Next.js に依存している箇所は次のとおり少ない。

  | 依存箇所 | 対象 |
  |---|---|
  | `next/link`、`next/navigation` の `useRouter` | 画面・コンポーネント 5 ファイル |
  | `NextResponse` | Route Handler 4 ファイル |
  | `next/headers` の `cookies()` | `src/lib/supabase.ts` |
  | `middleware.ts`（未ログイン時のリダイレクト） | 1 ファイル |
  | `metadata` | `src/app/layout.tsx` |

- サムネイル生成に使っている sharp はネイティブモジュールのため、Node.js が動く実行環境に限られる（Cloudflare Workers などでは動かない）。
- Supabase 側には RLS と Storage のポリシーが設定済みで、自分のデータ以外にはアクセスできない。

## 決定

フロントエンドを **Vite + React + TanStack Router**、バックエンドを **Hono** とし、ホスティングは引き続き **Vercel** とする。

### 構成

| 区分 | 採用技術 | 備考 |
|---|---|---|
| フロントエンド | Vite + React + TanStack Router（ファイルベースルーティング） | CSS Modules と `@/` エイリアスはそのまま使う |
| バックエンド | Hono | Vercel Functions 上で動かす。sharp も引き続き使える |
| ホスティング | Vercel | Vite の静的配信 + Vercel Functions。プレビュー環境の仕組みを維持する |
| BaaS | Supabase | 変更なし |

```mermaid
graph TB
    Browser[ブラウザ]

    subgraph Vercel
        SPA[静的ファイル<br/>Vite + React + TanStack Router]
        API[Vercel Functions<br/>Hono]
    end

    subgraph Supabase
        Auth[Supabase Auth]
        DB[(PostgreSQL)]
        Storage[(Supabase Storage)]
    end

    Browser -->|/api 以外| SPA
    Browser -->|/api/*| API
    Browser -->|ログイン・ログアウト| Auth
    API --> Auth
    API --> DB
    API --> Storage
```

### Next.js の機能の置き換え先

| Next.js での実装 | 移行後 |
|---|---|
| `layout.tsx` の `metadata` | `index.html` の `<head>` に直接書く |
| `layout.tsx` の `<html lang="ja"><body>` | `index.html` に直接書く。React は `<div id="root">` に描画する |
| `layout.tsx` の `{children}` | `src/routes/__root.tsx` の `<Outlet />` |
| `layout.tsx` の `import './globals.css'` | `src/main.tsx` で読み込む |
| `(main)` ルートグループ + `middleware.ts` の認証リダイレクト | パスレスルート `src/routes/_auth.tsx` の `beforeLoad` でセッションを確認し、なければ `/login` にリダイレクトする |
| `next/link`、`useRouter` | TanStack Router の `Link`、`useNavigate` |
| Route Handler と `NextResponse` | Hono のルートと `c.json()` |
| `next/headers` の `cookies()` | Hono の `getCookie` / `setCookie` |

`beforeLoad` での確認は画面を切り替えるためのもので、本当の認証チェックはこれまでどおり API 側の `supabase.auth.getUser()` で行う。

ログイン必須のアプリで検索エンジン向けの対応は不要なため、metadata は `index.html` に固定で書けば足りる。ページごとにタイトルを変える必要が出たら、TanStack Router の `head` オプションと `<HeadContent />` で追加する。

移行後のルート構成は次のとおり。

```
src/routes/
├── __root.tsx
├── login.tsx                 # /login
├── _auth.tsx                 # パスレスルート：beforeLoad で認証チェック
└── _auth/
    ├── index.tsx             # /
    └── drinks/
        ├── new.tsx           # /drinks/new
        └── $id.edit.tsx      # /drinks/:id/edit
```

### ログインセッションの扱い

フロントエンドの Supabase クライアントは、引き続き `@supabase/ssr` の `createBrowserClient` を使い、セッションを cookie に保存する。

- 移行の前後で cookie の形式が変わらないため、ログインし直す必要がない。
- バックエンドは、移行中も移行後も同じ方法（cookie を読む）で認証できる。

`Authorization: Bearer` ヘッダー方式への変更は、必要になったら移行完了後に別の作業として検討する。

### 検討した他の構成

| 構成 | 採用しなかった理由 |
|---|---|
| Vite + React の SPA のみ（バックエンドなし。ブラウザから直接 Supabase を使う） | 最もシンプルだが、ファイル検証やアップロード処理の流れをブラウザ側に作り直す必要があり、今と挙動が変わる範囲が大きい。移行後に、RLS があれば不要と分かった API から少しずつ減らす余地は残す |
| Vite + React + Hono を Cloudflare Workers で動かす | sharp が動かず、サムネイル生成の方式を変える必要がある。Vercel のプレビュー環境も作り直しになる |
| SvelteKit など React 以外のフレームワーク | 既存の React コンポーネントをすべて書き直す必要がある。シンプルにするという目的には Vite + React で足りる |

## 移行ステップ

一括で作り変えるのではなく、フロントエンドと API の境目（`/api`）で分け、段階的に本番へ反映する。

| フェーズ | 内容 | 本番への反映 |
|---|---|---|
| 1. バックエンド | Next.js の中に Hono を入れ、API を 1 本ずつ Hono へ移す | エンドポイントごとに反映する |
| 2. フロントエンド準備 | Vite + TanStack Router の新しいフロントを Next.js と並べて作る | コードは master に入るが、本番の挙動は変わらない |
| 3. 切り替え | Next.js を外し、Vite + Hono の構成にする | 1 回のデプロイで切り替える（プレビューで確認してから） |

### フェーズ 1：Next.js の中で API を Hono に移す

Hono の `hono/vercel` アダプタを使い、Next.js の Route Handler の中で Hono を動かす。

```ts
// src/app/api/[[...route]]/route.ts
import { handle } from 'hono/vercel';
import { app } from '@/server/app'; // Next.js に依存しない Hono アプリ

export const GET = handle(app);
export const POST = handle(app);
export const PUT = handle(app);
export const DELETE = handle(app);
```

Next.js のルーティングでは、`api/drinks/route.ts` のような具体的なルートが `[[...route]]` より優先される。これを利用して、次の手順で進める。

1. **Hono の受け口だけを追加する。** Hono アプリは空の状態で置く。既存のルートが優先されるため、挙動は変わらない。
2. **1 PR につき 1 エンドポイントずつ移す。** Hono に実装を追加し、対応する Next.js の Route Handler を削除すると、その URL は Hono が受けるようになる。リスクの低い順に次のように進める。
   1. `GET /api/drinks/:id/originalImage`（読み取りのみ）
   2. `GET /api/drinks`
   3. `GET /api/drinks/:id`
   4. `POST /api/drinks/:id/image`（sharp が Hono 経由で動くことの確認を兼ねる）
   5. `POST /api/drinks`
   6. `PUT /api/drinks/:id`、`DELETE /api/drinks/:id`
3. **Supabase のサーバー用クライアントを置き換える。** `src/lib/supabase.ts` の `next/headers` を、Hono の `getCookie` / `setCookie` を使う形にする。これで `src/server/` 以下が Next.js に依存しなくなる。

このフェーズの間、フロントエンドは今の Next.js のままで、変更は不要である。

### フェーズ 2：新しいフロントエンドを並べて作る

1. **Vite を導入する。** `vite.config.ts`、`index.html`、`src/main.tsx`、`src/routes/__root.tsx` を追加し、`vite build` が通る状態にする。本番は引き続き Next.js でビルドされるため、影響はない。
2. **1 PR につき 1 画面ずつ TanStack Router へ移す。** `login` → `/` → `drinks/new` → `drinks/$id/edit` の順に移し、`_auth.tsx` も追加する。Next.js 側の画面は切り替えまで残す。
   - `next/link` を使っている `Header` と `DrinkCard` は、新しいフロントエンド用の版を一時的に複製する。切り替え時に古い方を削除する。
   - ローカルでは、Vite の `server.proxy` で `/api` を `next dev` に転送して動作を確認する。
3. **環境変数名は変えない。** Vite の `envPrefix: ['VITE_', 'NEXT_PUBLIC_']` で、今の `NEXT_PUBLIC_SUPABASE_*` をそのまま読めるようにする。切り替え時に Vercel の環境変数を変える必要をなくすためである。名前の変更は移行完了後に別途行う。

### フェーズ 3：切り替え

1 つの PR で次の変更を行う。

- `vercel.json` に以下を書く。
  - `"framework": "vite"`
  - `/api` 以外へのアクセスを `index.html` に返す rewrite
  - `/api/*` を Hono に回す設定
- Hono の受け口を `src/app/api/[[...route]]/route.ts` から Vercel Functions（`api/` ディレクトリ）に移す。`src/server/app.ts` 本体は変えない。
- `next`、`src/app/`、`middleware.ts`、`next.config.ts` を削除する。

フレームワークの指定を Vercel のダッシュボードではなく `vercel.json` に書くことで、この PR のブランチのプレビュー（stg）だけが新しい構成でビルドされ、本番は影響を受けない。プレビューで確認してから master にマージする。問題があれば Vercel の Instant Rollback で直前のデプロイに戻す。

### 却下した案：前段でルーティングを挟み、画面単位で本番に切り替える

フロントエンドも画面単位で本番に出す方法として、次の 2 つを検討したが、いずれも採用しない。

#### 案 1：Vercel プロジェクトを 2 つに分け、rewrite で振り分ける

既存の Next.js プロジェクトとは別に Vite のフロントエンド用の Vercel プロジェクトを作り、Next.js 側の rewrite で、移行済みの画面へのアクセスを新しいプロジェクトに転送する。

却下した理由は次のとおり。

- **プレビュー環境の対応づけが複雑になる。** feature ブランチのプレビューごとに「どの新フロントエンドのプレビューへ転送するか」を対応づける必要があり、整えたばかりのプレビューの仕組み（feature ブランチ → stg 用 Supabase）が崩れる。
- **管理する設定が 2 倍になる。** 環境変数やデプロイ設定をプロジェクトごとに持つことになる。
- **静的ファイルのパスが衝突しないようにする必要がある。** Vite 側の `base` を変えるなどの調整が必要になる。
- 移行が終われば不要になる仕組みのために、これらの手間をかけることになる。

#### 案 2：Next.js の中で TanStack Router を動かす

`src/app/[...spa]/page.tsx` というクライアント専用のページの中で TanStack Router を動かし、Next.js の画面を削除するたびに、その URL を TanStack Router 側に任せる。同じドメイン・同じデプロイで済むため、プレビュー環境や cookie は今のままである。

却下した理由は次のとおり。

- **2 つのルーターがブラウザの履歴を同時に扱う。** 戻るボタンなどの挙動を確認する必要がある。
- **新旧の画面をまたぐ移動はページの再読み込みになる。**
- **`/` を最後まで移せない。** `/` は `(main)/page.tsx` とオプショナルキャッチオールルートが衝突するため。
- **TanStack Router のルート定義の自動生成が使いにくい。** Vite プラグインではなく CLI で生成する必要があるなど、移行中だけの仕組みが増える。

#### まとめ

フロントエンドは 4 画面・合計 500 行ほどの規模である。画面単位で本番に出す仕組みを作るより、次の方がリスクも手間も小さいと判断した。

- コードはフェーズ 2 で少しずつ master に入れる。
- 挙動の切り替えは、プレビューで確認した 1 回のデプロイで行う。
- 問題があれば Instant Rollback で即座に戻す。

## 影響

- 移行完了時に、`docs/architecture.md`（技術スタック、システム構成図、認証、環境変数、最適化方針）と `docs/repository-structure.md` を更新する。
- 移行中は Next.js 用と Vite 用の画面・コンポーネントが一時的に重複する。重複はフェーズ 3 で解消する。
- 環境変数名 `NEXT_PUBLIC_*` は移行後もしばらく残る。名前の変更は別作業とする。
