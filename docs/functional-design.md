# 機能設計書

## 1. システム構成図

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

- **静的ファイル**: Vite でビルドした React の SPA。Vercel から配信し、画面の切り替えは TanStack Router で行う
- **Vercel Functions**: Hono で実装した API（`/api/*`）を提供
- **Supabase Auth**: メール+パスワード認証、セッション管理
- **PostgreSQL**: Supabase上のデータベース。ユーザー情報・お酒の記録データを永続化
- **Supabase Storage**: アップロードされた画像ファイル（元画像・サムネイル）を保存

## 2. データモデル定義

### ER図

```mermaid
erDiagram
    auth_users ||--o| users : "id を共有"
    users ||--o{ drinks : "has many"

    auth_users {
        uuid id PK "Supabase Auth が管理"
    }

    users {
        uuid id PK, FK "ユーザーID"
        timestamptz created_at "作成日時"
        timestamptz updated_at "更新日時"
    }

    drinks {
        uuid id PK
        uuid user_id FK "ユーザーID"
        string name "お酒の名前"
        decimal rating "評価（1.0〜10.0）"
        text memo "感想メモ（任意）"
        string image_path "サムネイルのファイル名（任意）"
        date drunk_at "飲んだ日付"
        timestamptz created_at "作成日時"
        timestamptz updated_at "更新日時"
        boolean archived "削除済みか"
    }
```

### テーブル定義

#### users テーブル

メールアドレスとパスワードは Supabase Auth の `auth.users` テーブルが管理し、`users` には持たない。

| カラム名 | 型 | 制約 | 説明 |
|----------|-----|------|------|
| id | UUID | PK, FK(auth.users.id) | ユーザーID（Supabase Auth のユーザーIDと同じ値） |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | 作成日時 |
| updated_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | 更新日時 |

#### drinks テーブル

| カラム名 | 型 | 制約 | 説明 |
|----------|-----|------|------|
| id | UUID | PK, DEFAULT gen_random_uuid() | 記録ID |
| user_id | UUID | FK(users.id) ON DELETE CASCADE, NOT NULL | ユーザーID |
| name | VARCHAR(255) | NOT NULL | お酒の名前 |
| rating | NUMERIC(3,1) | NOT NULL, CHECK(1.0〜10.0) | 評価 |
| memo | TEXT | NULL | 感想メモ |
| image_path | VARCHAR(500) | NULL | サムネイルのファイル名（`<image_uuid>.<ext>.webp`）。末尾の `.webp` を除くと元画像のファイル名になる |
| drunk_at | DATE | NOT NULL | 飲んだ日付 |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | 作成日時 |
| updated_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | 更新日時 |
| archived | BOOLEAN | NOT NULL, DEFAULT false | 削除済みかどうか。記録の削除時に true にする |

**インデックス:**
- `drinks(user_id)` - ユーザーごとの記録取得
- `drinks(user_id, drunk_at)` - 日付順の一覧表示
- `drinks(user_id, name)` - 名前検索（検索は画面側で行うため、現在は使用していない）

**アクセス制御:**
- どちらのテーブルも RLS（行単位のアクセス制御）を有効にし、ログイン中のユーザー本人の行だけにアクセスを許可する

## 3. 画面遷移図

```mermaid
stateDiagram-v2
    [*] --> ログイン画面

    ログイン画面 --> 記録一覧画面 : ログイン成功

    記録一覧画面 --> 記録作成画面 : 新規作成ボタン
    記録一覧画面 --> 記録編集画面 : 編集ボタン
    記録一覧画面 --> 元画像オーバーレイ : サムネイルタップ
    元画像オーバーレイ --> 記録一覧画面 : Xボタン / 画像以外をタップ / 取得失敗

    記録作成画面 --> 記録一覧画面 : 保存 / キャンセル

    記録編集画面 --> 記録一覧画面 : 保存 / キャンセル / 削除完了

    記録一覧画面 --> ログイン画面 : ログアウト
```

## 4. ワイヤフレーム

### 4.1 ログイン画面

```
┌─────────────────────────┐
│                         │
│      liquor-notes       │
│                         │
│  ┌───────────────────┐  │
│  │ メールアドレス     │  │
│  └───────────────────┘  │
│  ┌───────────────────┐  │
│  │ パスワード         │  │
│  └───────────────────┘  │
│                         │
│  ┌───────────────────┐  │
│  │    ログイン        │  │
│  └───────────────────┘  │
│                         │
└─────────────────────────┘
```

### 4.2 記録一覧画面

```
┌─────────────────────────┐
│ liquor-notes    [logout] │
│─────────────────────────│
│ ┌───────────┐ [＋新規]  │
│ │🔍 名前検索 │           │
│ └───────────┘           │
│ 評価: [すべて ▼]        │
│─────────────────────────│
│ ┌───────────────────────┐│
│ │ ┌─────┐ 山崎12年[編集]││
│ │ │     │ ★ 8.5        ││
│ │ │ IMG │ 2026/02/10   ││
│ │ └─────┘              ││
│ │ 香りが華やかで、口当た ││
│ │ りがまろやか。         ││
│ └───────────────────────┘│
│ ┌───────────────────────┐│
│ │ ┌─────┐ 獺祭      [編集]││
│ │ │     │ ★ 9.0        ││
│ │ │ IMG │ 2026/02/05   ││
│ │ └─────┘              ││
│ │ フルーティーで飲みやす ││
│ │ い。                   ││
│ └───────────────────────┘│
│           ...           │
└─────────────────────────┘
```

### 4.3 記録作成画面

```
┌─────────────────────────┐
│ ← 戻る        記録作成   │
│─────────────────────────│
│                         │
│  ┌───────────────────┐  │
│  │                   │  │
│  │   写真を選択       │  │
│  │   またはカメラ撮影  │  │
│  │                   │  │
│  └───────────────────┘  │
│                         │
│  お酒の名前 *            │
│  ┌───────────────────┐  │
│  │                   │  │
│  └───────────────────┘  │
│                         │
│  評価 *                  │
│  1.0 ──●────────── 10.0 │
│          7.5             │
│                         │
│  飲んだ日付 *             │
│  ┌───────────────────┐  │
│  │ 2026/02/15        │  │
│  └───────────────────┘  │
│                         │
│  感想メモ                │
│  ┌───────────────────┐  │
│  │                   │  │
│  │                   │  │
│  └───────────────────┘  │
│                         │
│  ┌───────────────────┐  │
│  │      保存する       │  │
│  └───────────────────┘  │
└─────────────────────────┘
```

### 4.4 記録編集画面

```
┌─────────────────────────┐
│ ← 戻る        記録編集   │
│─────────────────────────│
│                  [削除]  │
│  ┌───────────────────┐  │
│  │                   │  │
│  │   写真を選択       │  │
│  │   またはカメラ撮影  │  │
│  │                   │  │
│  └───────────────────┘  │
│                         │
│  お酒の名前 *            │
│  ┌───────────────────┐  │
│  │                   │  │
│  └───────────────────┘  │
│                         │
│  評価 *                  │
│  1.0 ──●────────── 10.0 │
│          7.5             │
│                         │
│  飲んだ日付 *             │
│  ┌───────────────────┐  │
│  │ 2026/02/15        │  │
│  └───────────────────┘  │
│                         │
│  感想メモ                │
│  ┌───────────────────┐  │
│  │                   │  │
│  │                   │  │
│  └───────────────────┘  │
│                         │
│  ┌───────────────────┐  │
│  │      保存する       │  │
│  └───────────────────┘  │
└─────────────────────────┘
```

## 5. コンポーネント設計

### 5.1 画面コンポーネント（ページ）

| コンポーネント | パス | 説明 |
|--------------|------|------|
| LoginPage | `/login` | ログイン画面 |
| DrinkListPage | `/` | 記録一覧画面（ホーム、全情報表示） |
| DrinkNewPage | `/drinks/new` | 記録作成画面 |
| DrinkEditPage | `/drinks/:id/edit` | 記録編集画面（削除もここから） |

### 5.2 共通UIコンポーネント

| コンポーネント | 説明 |
|--------------|------|
| Header | アプリヘッダー（タイトル、ログアウトボタン） |
| DrinkCard | 一覧用カード。上段左に正方形サムネイル、上段右に名前・評価・日付、下段に感想メモ、編集ボタン。サムネイルタップでオーバーレイ表示 |
| ImageOverlay | 元画像のオーバーレイ表示（サムネイルタップで開き、元画像URLを取得して表示。読み込み中はスピナー表示。右上のXボタンまたは画像以外のタップで閉じる） |
| RatingInput | 評価入力（スライダー、1.0〜10.0、0.1刻み） |
| RatingDisplay | 評価表示 |
| ImageUploader | 画像アップロード（カメラ撮影 / ファイル選択） |
| SearchBar | 名前検索バー |
| RatingFilter | 評価フィルタ |
| ConfirmDialog | 削除確認ダイアログ |

## 6. API設計

`/api` 以下のエンドポイントは Hono で実装する（`src/server/`）。

### 6.1 認証

ログイン・ログアウトの API は設けない。ブラウザから Supabase Auth を直接呼び出す（`supabase.auth.signInWithPassword` / `signOut`）。

ログインするとセッションが cookie に保存され、同じオリジンの API へのリクエストで自動的に送られる。API はこの cookie を使って、リクエストごとに Supabase Auth でユーザーを確認する。

### 6.2 お酒の記録

すべてのエンドポイントは認証必須で、自分の記録だけを対象とする。

#### 共通のエラー

エラー時のレスポンスは次の形式で返す。

```json
{
  "error": "Drink not found"
}
```

- `401`: 未ログイン
- `500`: Supabase での処理に失敗。リクエストの値のうち API で検証するのは、お酒の名前が空でないことと画像だけで、それ以外でデータベースの制約に違反した場合（評価が範囲外など）も `500` になる

`GET /api/drinks/:id`、`GET /api/drinks/:id/originalImage`、`POST /api/drinks/:id/image` で記録の取得に失敗した場合は、原因によらず `404` を返す。

以下の各エンドポイントには、これ以外のエラーと、`500` のうち補足が必要なものだけを記載する。

#### Drink の形式

`GET /api/drinks`、`GET /api/drinks/:id`、`PUT /api/drinks/:id` が返す記録の形式（`src/types/index.ts` の `Drink`）。

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| id | string | Yes | 記録ID（UUID） |
| name | string | Yes | お酒の名前 |
| rating | number | Yes | 評価（1.0〜10.0） |
| memo | string | No | 感想メモ。未登録の場合は省略 |
| thumbnailUrl | string | No | 画像。未登録の場合は省略。値の内容はエンドポイントによって異なる |
| drunkAt | string | Yes | 飲んだ日付（`YYYY/MM/DD`） |

#### GET /api/drinks
記録の一覧を、飲んだ日付の新しい順にすべて取得

クエリパラメータはない。名前の検索と評価のフィルタは、取得した一覧に対して画面側で行う。

**処理内容:**
- 削除済み（`drinks.archived` が true）の記録は含めない
- `thumbnailUrl` には、サムネイルの署名付きURL（有効期限60秒）を入れる。発行に失敗した場合は省略する

**レスポンス（200）:**
```json
[
  {
    "id": "xxxx-xxxx-xxxx-xxxx",
    "name": "山崎12年",
    "rating": 8.5,
    "memo": "香りが華やかで...",
    "thumbnailUrl": "https://<project>.supabase.co/storage/v1/object/sign/liquor-notes-thumbnail/...",
    "drunkAt": "2026/02/10"
  }
]
```

#### GET /api/drinks/:id
記録を1件取得（編集画面で使用）

**処理内容:**
- `thumbnailUrl` には、サムネイルではなく元画像の署名付きURL（有効期限60秒）を入れる。発行に失敗した場合は省略する

**レスポンス（200）:** Drink

**エラー:**
- `404`: 指定した id の記録が存在しない（または他ユーザーの記録）

#### POST /api/drinks
記録を作成（画像以外）

画像は、作成後に `POST /api/drinks/:id/image` で登録する。

**リクエスト（application/json）:**

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| name | string | Yes | お酒の名前 |
| rating | number | Yes | 評価（1.0〜10.0） |
| memo | string | No | 感想メモ |
| drunk_at | string | Yes | 飲んだ日付（`YYYY-MM-DD`） |

**レスポンス（201）:**
```json
{
  "id": "xxxx-xxxx-xxxx-xxxx"
}
```

**エラー:**
- `400`: お酒の名前が空（空白だけの場合を含む）

#### POST /api/drinks/:id/image
記録に画像をアップロード

**リクエスト（multipart/form-data）:**

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| image | file | Yes | 画像ファイル（JPEG/PNG、10MB以下） |

**処理内容:**
- 元画像を `liquor-notes` バケットに `<user_id>/<image_uuid>.<ext>` で保存
- sharp で 80×80 webp のサムネイルを生成し `liquor-notes-thumbnail` バケットに `<user_id>/<image_uuid>.<ext>.webp` で保存
- `drinks.image_path` を `<image_uuid>.<ext>.webp` に更新

**レスポンス（200）:**
```json
{}
```

**エラー:**
- `400`: 画像がない、ファイルサイズ超過（10MB超）、または対応外の拡張子
- `404`: 指定した id の記録が存在しない（または他ユーザーの記録）
- `500`: サムネイルの生成、ストレージへのアップロード、または記録の更新に失敗

#### GET /api/drinks/:id/originalImage
記録の元画像（サムネイルではなくアップロードした画像そのもの）の署名付きURLを取得

**処理内容:**
- `drinks.image_path`（`<image_uuid>.<ext>.webp`）の末尾 `.webp` を取り除き、`liquor-notes` バケットの `<user_id>/<image_uuid>.<ext>` を対象にする
- 有効期限60秒の署名付きURLを発行する

**レスポンス（200）:**
```json
{
  "originalImageUrl": "https://<project>.supabase.co/storage/v1/object/sign/liquor-notes/..."
}
```

**エラー:**
- `404`: 記録が存在しない、他ユーザーの記録、アーカイブ済み、または画像が登録されていない
- `500`: 署名付きURLの発行に失敗

#### PUT /api/drinks/:id
記録を更新（画像以外）

画像を変更する場合は、更新後に `POST /api/drinks/:id/image` を呼び出す。

**リクエスト（application/json）:** `POST /api/drinks` と同じ形式。`memo` を省略すると、登録済みの感想メモは消える

**レスポンス（200）:** 更新後の Drink。`thumbnailUrl` には、URL ではなく `drinks.image_path` の値がそのまま入る（画面では使用していない）

**エラー:**
- `400`: お酒の名前が空（空白だけの場合を含む）
- `404`: 指定した id の記録が存在しない（または他ユーザーの記録）

#### DELETE /api/drinks/:id
記録を削除

**処理内容:**
- 行は削除せず、`drinks.archived` を true に更新する。画像も Supabase Storage に残す

**レスポンス（204）:** No Content

**エラー:**
- `404`: 指定した id の記録が存在しない（または他ユーザーの記録）
