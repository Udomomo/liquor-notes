# Liquor Notes
お酒のレビューを記録するWebアプリケーションです。Vite + React（TanStack Router）+ Hono + Vercel + Supabaseで構築されています。

# 開発方法
- devcontainerを使用します。VS Codeでレポジトリを開き、devcontainerを起動してください。
- `scripts/dev-up.sh` を実行するとローカルのSupabaseが起動し、`.env.local` が生成されます。その後 `pnpm dev` でアプリを起動してください。
  - ログインには `supabase/seed.sql` のテストユーザーを使います。
  - Claude Codeのクラウドセッションでも同じ手順で動作確認できます。詳細は `docs/development-guidelines.md` を参照してください。
- 原則としてsupabaseの設定やデータスキーマはsupabaseディレクトリ内で管理し、supabase CLIを使用してremoteにpushする運用です。remoteでの直接の変更は可能な限り避けてください。
  - remoteとの同期の際は `supabase project link -p <project-ref>` を実行します。project-refはsupabaseプロジェクトのURLの一部です。
  - `supabase db push` でローカルのスキーマをremoteに反映させます。
  - `supabase config push` で設定変更をremoteに反映させます。

# デプロイ
- masterブランチが更新されると自動的にprd環境にデプロイされます。
- featureブランチが更新されると自動的にstg環境にデプロイされます。
  - stg環境は、VercelはPreviewを利用、Supabaseはstg用のプロジェクトを使用します。
