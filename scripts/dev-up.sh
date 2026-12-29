#!/usr/bin/env bash
# 動作確認に必要なもの（ローカルの Supabase、.env.local、依存パッケージ）を用意する。
# devcontainer と Claude Code のクラウドセッションの両方で使う。何度実行してもよい。
# 動作確認が不要なセッションもあるため、毎回自動実行はせず、必要なときに実行する。
# 背景: adr/02-cloud-session-environment.md
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

readonly ENV_FILE=.env.local
readonly DOCKERD_LOG=/tmp/dockerd.log

die() {
  echo "エラー: $*" >&2
  exit 1
}

is_cloud() {
  [ "${CLAUDE_CODE_REMOTE:-}" = "true" ]
}

# stg・本番に接続する .env.local を上書きしたり、そのまま動作確認に使ったりしないようにする
check_env_file() {
  [ -f "$ENV_FILE" ] || return 0
  local url
  url=$(sed -n 's/^NEXT_PUBLIC_SUPABASE_URL=//p' "$ENV_FILE" | tail -1 | tr -d "\"'")
  case "$url" in
    '' | http://127.0.0.1:* | http://localhost:*) ;;
    *) die "$ENV_FILE がローカル以外の Supabase を指しています。退避してから実行してください。" ;;
  esac
}

start_dockerd() {
  docker info >/dev/null 2>&1 && return 0
  is_cloud || die "Docker に接続できません。devcontainer の Docker が起動しているか確認してください。"

  echo "dockerd を起動します"
  setsid nohup dockerd >"$DOCKERD_LOG" 2>&1 </dev/null &
  for _ in $(seq 30); do
    docker info >/dev/null 2>&1 && return 0
    sleep 1
  done
  tail -20 "$DOCKERD_LOG" >&2
  die "dockerd が起動しませんでした（ログ: $DOCKERD_LOG）"
}

start_supabase() {
  local args=()
  if is_cloud; then
    # 既定の public.ecr.aws は、クラウド環境のネットワーク設定では取得できない
    export SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io
    # クラウド環境では起動できず、アプリでも使っていない
    export SUPABASE_REALTIME_ENABLED=false
    args=(-x studio,imgproxy,logflare,vector,edge-runtime,realtime,mailpit,postgres-meta)
  fi
  # Docker が異常終了すると停止したコンテナが残り、supabase start が失敗するため片付ける（DB のデータは残る）
  if [ -n "$(docker ps -aq --filter 'name=^supabase_db_liquor-notes$' --filter status=exited)" ]; then
    supabase stop
  fi
  # 出力に接続用のキーが含まれるため、標準出力には出さない
  supabase start "${args[@]}" >/dev/null
}

write_env_file() {
  local status url key tmp
  status=$(supabase status -o env 2>/dev/null)
  url=$(sed -n 's/^API_URL="\(.*\)"$/\1/p' <<<"$status")
  key=$(sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p' <<<"$status")
  if [ -z "$url" ] || [ -z "$key" ]; then
    die "supabase status から接続情報を取得できませんでした"
  fi

  # 接続情報以外の行は残す
  tmp=$(mktemp)
  if [ -f "$ENV_FILE" ]; then
    sed -E -e '/^NEXT_PUBLIC_SUPABASE_(URL|ANON_KEY)=/d' -e '$a\' "$ENV_FILE" >"$tmp"
  fi
  {
    echo "NEXT_PUBLIC_SUPABASE_URL=$url"
    echo "NEXT_PUBLIC_SUPABASE_ANON_KEY=$key"
  } >>"$tmp"
  cat "$tmp" >"$ENV_FILE"
  rm -f "$tmp"
}

for cmd in docker supabase pnpm; do
  command -v "$cmd" >/dev/null || die "$cmd が見つかりません。devcontainer またはクラウド環境のセットアップを確認してください。"
done

check_env_file
pnpm install --frozen-lockfile
start_dockerd
start_supabase
write_env_file

echo
echo "準備ができました。pnpm dev でアプリを起動し、http://localhost:3000/login を開いてください。"
echo "テストユーザー: test@example.com / password123"
