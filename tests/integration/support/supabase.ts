import { http, HttpResponse } from 'msw';

// Supabase への通信の mock。固定のデータを返し、drinks テーブルへのリクエストを記録する。

const SUPABASE_URL = 'http://supabase.test';
const ACCESS_TOKEN = 'header.payload.signature';

export const USER_ID = '00000000-0000-4000-8000-000000000001';

export const yamazaki = {
  id: '00000000-0000-4000-8000-00000000000a',
  name: '山崎12年',
  rating: 8.5,
  memo: '香りが華やか',
  image_path: null,
  drunk_at: '2026-02-10',
};

export const dassai = {
  id: '00000000-0000-4000-8000-00000000000b',
  name: '獺祭 純米大吟醸',
  rating: 9,
  memo: 'フルーティー',
  image_path: '00000000-0000-4000-8000-0000000000b1.png.webp',
  drunk_at: '2026-02-05',
};

const drinks = [yamazaki, dassai];

// 新規作成したレビュー。一覧には含めず、作成後の画像アップロードで参照できるようにする
const created = { ...yamazaki, id: '00000000-0000-4000-8000-00000000000c' };

const findDrink = (idQuery: string) =>
  [...drinks, created].find((d) => idQuery === `eq.${d.id}`);

// @supabase/ssr が保存する形式の、ログイン済みセッションの cookie
const session = {
  access_token: ACCESS_TOKEN,
  refresh_token: 'refresh-token',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: USER_ID },
};
export const sessionCookie = `sb-supabase-auth-token=base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`;

type SupabaseRequest = {
  method: string;
  query: Record<string, string>;
  body: unknown;
};

let requests: SupabaseRequest[] = [];

export const getSupabaseRequests = (method: string) => requests.filter((r) => r.method === method);

type UploadedFile = {
  bucket: string;
  path: string;
  contentType: string | null;
};

let uploadedFiles: UploadedFile[] = [];

export const getUploadedFiles = () => uploadedFiles;

export const resetSupabaseRequests = () => {
  requests = [];
  uploadedFiles = [];
};

const isAuthorized = (request: Request) =>
  request.headers.get('authorization') === `Bearer ${ACCESS_TOKEN}`;

// 1 件だけを求めるリクエストで、該当する行がないときの応答
const noRows = () =>
  HttpResponse.json(
    {
      code: 'PGRST116',
      details: 'The result contains 0 rows',
      hint: null,
      message: 'Cannot coerce the result to a single JSON object',
    },
    { status: 406 },
  );

const unauthorized = () => HttpResponse.json({ message: 'Unauthorized' }, { status: 401 });

const recordRequest = async (request: Request): Promise<SupabaseRequest> => {
  const text = await request.text();
  const recorded = {
    method: request.method,
    query: Object.fromEntries(new URL(request.url).searchParams),
    body: text ? JSON.parse(text) : undefined,
  };
  requests.push(recorded);
  return recorded;
};

// 署名付き URL から、対象のファイルと有効期限を確認できるようにする
const toSignedPath = (bucket: string, path: string, expiresIn: number) =>
  `/object/sign/${bucket}/${path}?expiresIn=${expiresIn}`;

export const EMAIL = 'test@example.com';
export const PASSWORD = 'password123';

export const supabaseHandlers = [
  http.post<never, { email: string; password: string }>(
    `${SUPABASE_URL}/auth/v1/token`,
    async ({ request }) => {
      const { email, password } = await request.json();
      return email === EMAIL && password === PASSWORD
        ? HttpResponse.json(session)
        : HttpResponse.json(
            { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' },
            { status: 400 },
          );
    },
  ),

  http.post(`${SUPABASE_URL}/auth/v1/logout`, ({ request }) =>
    isAuthorized(request) ? new HttpResponse(null, { status: 204 }) : unauthorized()),

  http.get(`${SUPABASE_URL}/auth/v1/user`, ({ request }) =>
    isAuthorized(request)
      ? HttpResponse.json({ id: USER_ID, aud: 'authenticated', email: EMAIL })
      : unauthorized()),

  // ログイン中のユーザーとして接続していなければ拒否する（実環境では RLS で拒否される）
  http.all(`${SUPABASE_URL}/rest/v1/drinks`, async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const { method, query, body } = await recordRequest(request);

    switch (method) {
      case 'GET': {
        if (!query.id) return HttpResponse.json(drinks);
        const drink = findDrink(query.id);
        return drink ? HttpResponse.json(drink) : noRows();
      }
      case 'POST':
        // 日付が空だと、実際の DB と同じく date 型に変換できずエラーになる
        if (!(body as { drunk_at: string }).drunk_at) {
          return HttpResponse.json(
            {
              code: '22007',
              details: null,
              hint: null,
              message: 'invalid input syntax for type date: ""',
            },
            { status: 400 },
          );
        }
        return HttpResponse.json({ id: created.id }, { status: 201 });
      case 'PATCH': {
        if (!query.select) return new HttpResponse(null, { status: 204 });
        const drink = findDrink(query.id);
        return drink ? HttpResponse.json(drink) : noRows();
      }
      default:
        return HttpResponse.json({ message: 'Method not allowed' }, { status: 405 });
    }
  }),

  // 複数ファイルの署名付き URL（一覧のサムネイル）
  http.post<{ bucket: string }, { expiresIn: number; paths: string[] }>(
    `${SUPABASE_URL}/storage/v1/object/sign/:bucket`,
    async ({ request, params }) => {
      if (!isAuthorized(request)) return unauthorized();
      const { expiresIn, paths } = await request.json();
      return HttpResponse.json(
        paths.map((path) => ({
          path,
          signedURL: toSignedPath(params.bucket, path, expiresIn),
          error: null,
        })),
      );
    },
  ),

  // 1 ファイルの署名付き URL（元画像）
  http.post<{ bucket: string; userId: string; fileName: string }, { expiresIn: number }>(
    `${SUPABASE_URL}/storage/v1/object/sign/:bucket/:userId/:fileName`,
    async ({ request, params }) => {
      if (!isAuthorized(request)) return unauthorized();
      const { bucket, userId, fileName } = params;
      const { expiresIn } = await request.json();
      return HttpResponse.json({
        signedURL: toSignedPath(bucket, `${userId}/${fileName}`, expiresIn),
      });
    },
  ),

  // 画像のアップロード（元画像とサムネイル）
  http.post<{ bucket: string; userId: string; fileName: string }>(
    `${SUPABASE_URL}/storage/v1/object/:bucket/:userId/:fileName`,
    ({ request, params }) => {
      if (!isAuthorized(request)) return unauthorized();
      const { bucket, userId, fileName } = params;
      const path = `${userId}/${fileName}`;
      uploadedFiles.push({ bucket, path, contentType: request.headers.get('content-type') });
      return HttpResponse.json({ Id: crypto.randomUUID(), Key: `${bucket}/${path}` });
    },
  ),
];
