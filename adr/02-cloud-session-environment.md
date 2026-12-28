# ADR 02: クラウドセッションでの動作確認環境

- ステータス: 承認済み
- 日付: 2026-12-24

## 背景

liquor-notes の開発は、ローカルで devcontainer を立ち上げ、その中に Claude Code をインストールして行っている。Claude Code のクラウドセッションでも、実際にアプリを動かして API の成否や画面崩れを確認できるようにしたい（#36）。

### 制約

- クラウドセッションは専用のコンテナで動き、`.devcontainer/` の内容は使われない。
- アプリは Supabase（Auth / Database / Storage）に依存しており、ローカルで動かすには Docker が必要である。
- アプリにはサインアップ導線がないため、ログインできるユーザーをあらかじめ用意する必要がある。
- クラウド環境のネットワークは許可リスト制である。
- クラウド環境のセットアップスクリプトの結果はファイルのみ保存され、起動したプロセスは残らない。また、約 5 分を超えると結果が保存されない。

### 現状の調査結果

2026-12-24 に、リポジトリのコピーを使ってクラウドセッション上で検証した。

| 項目 | 結果 |
|---|---|
| Docker | `dockerd` は入っているが、起動していない。手動で起動すれば使える |
| Supabase のイメージ取得 | `public.ecr.aws`（CLI の既定）と `ghcr.io` は、イメージ本体の配信元ホストが許可されておらず失敗する。Docker Hub からは取得できる |
| Supabase の起動 | realtime は初期化時の待ち受けに失敗する。コンテナに IPv6 がないためと考えられる。無効にすると全体が起動する（イメージ取得済みで約 25 秒） |
| Node.js / pnpm | 標準のバージョン（22 系 / 10 系）は `package.json` の `engines` と合わず、`pnpm install` が失敗する。指定のバージョンを入れれば成功する |
| ログイン | 既存の `supabase/seed.sql` のテストユーザーで、ログイン画面からログインできる |
| アプリの動作 | 一覧の表示、画像の登録、元画像の取得ができる |
| 画像のシード | `config.toml` の `objects_path` で投入でき、アプリの API が返す URL から取得できる |

アプリは Supabase の realtime を使っていない。また、`.devcontainer/Dockerfile` の Supabase CLI は arm64 版に固定されており、x86_64 のクラウド環境では使えない。

## 決定

クラウドセッションの中で**ローカル用の Supabase を起動**し、`supabase/` のマイグレーションとシードを使って動作確認する。stg・本番の Supabase には接続しない。

### 構成

```mermaid
graph TB
    subgraph Cloud[クラウドセッションのコンテナ]
        Browser[Chromium<br/>Playwright]
        App[next dev<br/>:3000]
        subgraph Docker[dockerd]
            Supabase[Supabase<br/>Auth / DB / Storage<br/>:54321]
        end
    end

    Browser --> App
    Browser -->|ログイン・画像の取得| Supabase
    App --> Supabase
```

### 役割分担

時間のかかる導入と、セッションごとに必要な起動を分ける。

| 置き場所 | 役割 |
|---|---|
| クラウド環境のセットアップスクリプト | Node.js、pnpm、Supabase CLI（amd64 版）の導入と、Docker イメージの事前取得 |
| `scripts/dev-up.sh`（新規） | `dockerd` の起動（クラウドのみ）、`supabase start`、`.env.local` の生成、`pnpm install` |
| `CLAUDE.md` | 動作確認の手順と、テストユーザーの記載 |
| `.devcontainer/Dockerfile` | Supabase CLI を CPU アーキテクチャに応じて選ぶ |

- `dev-up.sh` は devcontainer でも使えるようにし、起動手順を 1 つにまとめる。クラウドかどうかは環境変数 `CLAUDE_CODE_REMOTE` で判定する。
- `dev-up.sh` は自動では実行せず、動作確認が必要なときに実行する。
- Node.js と pnpm は `package.json` の `engines`、Supabase CLI は `.devcontainer/Dockerfile` のバージョンに合わせる。

### クラウドでの Supabase の起動設定

`config.toml` は変更せず、環境変数と起動オプションで指定する。

| 設定 | 理由 |
|---|---|
| `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io` | 許可ホストを追加せずにイメージを取得できる |
| `SUPABASE_REALTIME_ENABLED=false` | realtime が起動できず、アプリでも使っていない |
| `-x` で studio、imgproxy、logflare、vector、edge-runtime、realtime、mailpit、postgres-meta を除外 | 動作確認に不要なサービスを省き、起動を軽くする |

### ログインとシードデータ

- **ユーザー:** `supabase/seed.sql` のテストユーザー（`test@example.com` / `password123`）を使う。ローカル専用の値であり、stg・本番には投入しない。
- **Supabase の接続情報:** `supabase status` の出力から `.env.local` を生成する。クラウド環境の環境変数やシークレットには何も登録しない。
- **画像（#14）:** 次の形で追加する。
  - 画像は `{user_id}/` 配下に置く必要があるため、テストユーザーの ID を `gen_random_uuid()` から固定の UUID に変える。
  - 元画像とサムネイルの両方をリポジトリに置き、`config.toml` の各バケットの `objects_path` で投入する。
  - `drinks.image_path` には、アプリの保存形式と同じ `{画像の UUID}.{拡張子}.webp` を入れる。

## 検討した他の案

| 案 | 採用しなかった理由 |
|---|---|
| 検証用または stg の Supabase プロジェクトに接続する | 接続情報の管理が必要になる。データがセッション間で共有され、マイグレーションの検証もしにくい |
| 型チェックとビルドだけをクラウドで行う | API の成否や画面崩れを確認できず、#36 の目的を満たせない |
| クラウドで devcontainer をそのまま起動する | コンテナの中でさらに Docker を動かすことになり、構成が複雑になる。必要なツールは直接導入できる |
| SessionStart hook で毎回自動起動する | 動作確認が不要なセッションでも起動を待つことになる |
| `public.ecr.aws` または `ghcr.io` を使う | 配信元ホストを許可リストに追加する必要がある。Docker Hub なら不要である |

## 影響

### 更新が必要なドキュメント

- `docs/architecture.md`：開発ツールに、ローカル用の Supabase と動作確認環境を追記する
- `docs/repository-structure.md`：`scripts/` とシード画像の置き場所を追記する
- `docs/development-guidelines.md`、`README.md`：動作確認の手順を追記する

### 進め方

1. `scripts/dev-up.sh` の追加と、`.devcontainer/Dockerfile`、`CLAUDE.md`、`docs/` の更新（#36）
2. セットアップスクリプトをクラウド環境に登録し、新しいセッションで動作を確認する（#36）
3. 画像のシードデータを追加する（#14）

### 残る課題

- セットアップスクリプト全体が約 5 分以内に終わり、結果が保存されるかは未確認である。
- セットアップスクリプトはクラウド環境側の設定で、リポジトリでは管理されない。Node.js、pnpm、Supabase CLI を更新するときは、あわせて更新する必要がある。
- Docker Hub の匿名での取得には回数制限があり、イメージの取得に失敗する可能性がある。
- ADR 01 の移行でアプリの起動コマンドが変わったら、手順を見直す。
- `next dev` は `AGENTS.md` を自動生成する。誤ってコミットしないための対応を #36 で決める。
