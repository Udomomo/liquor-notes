# 開発ガイドライン

## 1. コーディング規約

### 言語
- TypeScript を使用（`strict: true`）
- `any` 型の使用は禁止。やむを得ない場合は `unknown` を使用し型ガードで絞り込む

### ファイル
- 1ファイル1エクスポートを基本とする（例外: 型定義ファイル）
- ファイルの末尾には改行を入れる

### インポート
- 相対パスではなくパスエイリアス（`@/`）を使用する
  - `import { Drink } from "@/types"`
  - `import { supabaseBrowser } from "@/lib/supabase-browser"`
- 例外として、Vercel Functions で動く `api/` と `src/server/` では、拡張子つきの相対パスを使用する
  - `import { drinks } from "./drinks.ts"`
  - Vercel Functions は `@/` や拡張子の省略を解決せず、ビルドが通っても実行時に失敗するため。`pnpm check:api` で確認できる

### 関数
- React コンポーネントはアロー関数で定義する
- コンポーネント以外の関数もアロー関数を基本とする
- 副作用のない関数を優先する

### エラーハンドリング
- API（`src/server/`）ではtry-catchで例外を捕捉し、適切なHTTPステータスコードを返す
- クライアントサイドではユーザーに分かりやすいエラーメッセージを表示する

## 2. 命名規則

### ファイル・ディレクトリ
| 対象 | 規則 | 例 |
|------|------|-----|
| コンポーネントディレクトリ | PascalCase | `DrinkCard/` |
| コンポーネントファイル | PascalCase | `DrinkCard.tsx` |
| CSS Modules | PascalCase + `.module.css` | `DrinkCard.module.css` |
| 画面のルートファイル | TanStack Router のファイルベースルーティングの規約に従う | `__root.tsx`, `_auth.tsx`, `$id.edit.tsx` |
| 画面の CSS Modules | ルートファイルと同じ名前 + `.module.css` | `new.module.css`, `$id.edit.module.css` |
| API のルートファイル | リソース名 | `drinks.ts` |
| ユーティリティ | camelCase | `toDrink.ts` |
| 型定義ファイル | camelCase | `index.ts` |

### コード
| 対象 | 規則 | 例 |
|------|------|-----|
| 変数・関数 | camelCase | `drinkName`, `handleSubmit` |
| 型・インターフェース | PascalCase | `Drink`, `DrinkFormData` |
| 定数 | UPPER_SNAKE_CASE | `MAX_IMAGE_SIZE` |
| CSSクラス名 | camelCase | `styles.cardContainer` |
| DB カラム名 | snake_case | `drunk_at`, `image_path` |
| API リクエストの項目 | snake_case | `drunk_at` |
| API レスポンスの項目 | camelCase | `drunkAt`, `thumbnailUrl` |

## 3. スタイリング規約

### CSS Modules
- コンポーネント固有のスタイルは CSS Modules を使用する
- グローバルスタイルは `src/globals.css` に記載する
- クラス名は camelCase で記述する

### レスポンシブデザイン
- モバイルファーストで記述する（デフォルトがモバイル、`@media` でPC対応）
- ブレイクポイント:
  - `768px` 以上: タブレット・PC

## 4. テスト規約

### ユニットテスト
- テスト可能な粒度のコンポーネント・関数は、実装時にユニットテストを作成する
- Vitest + React Testing Library を使用
- テストファイルは対象ファイルと同階層に `*.test.ts(x)` として配置

### 統合テスト
- `pnpm test` で実行する
- `tests/integration/` に配置する
- 画面の操作から API の処理までは実際のコードを動かし、Supabase への通信だけを MSW で mock する
- 画面の表示に加えて、Supabase に送られる内容（条件・登録内容）を確認する
- 画面から `/api` へのリクエストは、`tests/integration/support/api.ts` で実際の Hono アプリに渡す。API のエンドポイントを追加したときは、ここにも追加する

### E2Eテスト
- 機能が安定した段階で段階的に導入する
- Playwright を使用

## 5. 動作確認

### 手順
1. `scripts/dev-up.sh` を実行する
2. `pnpm dev` でアプリを起動する
3. `http://localhost:3000/login` を開き、`supabase/seed.sql` のテストユーザー（`test@example.com` / `password123`）でログインする

`scripts/dev-up.sh` は、ローカルの Supabase の起動、`.env.local` の生成、`pnpm install` を行う。`.env.local` がローカル以外の Supabase を指している場合は、上書きせずに停止する。

`pnpm dev` は Vite の開発サーバーで、画面と `/api` 以下の API の両方を 3000 番ポートで動かす。

### データの初期化
マイグレーションやシードを変更したとき、またはデータを初期状態に戻したいときは、次を実行する。

```bash
supabase stop --no-backup
scripts/dev-up.sh
```

### クラウドセッションの環境
- Node.js、pnpm、Supabase CLI は、クラウド環境のセットアップスクリプト（claude.ai の環境設定）で導入する
- セットアップスクリプトは、Node.js と pnpm のバージョンを `package.json` の `engines` から、Supabase CLI のバージョンを `.devcontainer/Dockerfile` の `SUPABASE_CLI_VERSION` から読み取る
- 導入結果は保存されて再利用されるため、バージョンを変更した直後は反映されないことがある。その場合は、環境設定でセットアップスクリプトを保存し直す

## 6. Git規約

### ブランチ戦略
- `master` ブランチを本番環境とする
- 作業ブランチは `master` から作成し、作業完了後にマージする

### ブランチ命名規則
```
feature/[説明]    # 新機能
fix/[説明]        # バグ修正
refactor/[説明]   # リファクタリング
docs/[説明]       # ドキュメント
```

例: `feature/drink-list`, `fix/image-upload`

### コミットメッセージ
[Conventional Commits](https://www.conventionalcommits.org/) に従う。

```
<type>: <description>
```

| type | 用途 |
|------|------|
| feat | 新機能 |
| fix | バグ修正 |
| refactor | リファクタリング |
| style | スタイル変更（機能に影響なし） |
| docs | ドキュメント |
| chore | ビルド・設定変更 |

例:
- `feat: add drink list page with infinite scroll`
- `docs: update functional design`

### コミット粒度
- 1つの論理的変更につき1コミット
- 動作する状態でコミットする
