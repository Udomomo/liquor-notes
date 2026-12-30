import { http } from 'msw';
import { app } from '@/server/app';
import { sessionCookie } from './supabase';

// 画面から /api へのリクエストを、mock ではなく実際の Hono アプリに渡す。

// ブラウザが送るのと同じように、ログイン済みの cookie を付ける
const callApi = async ({ request }: { request: Request }) => {
  const headers = new Headers(request.headers);
  headers.set('cookie', sessionCookie);
  return app.fetch(new Request(request, { headers }));
};

const DRINKS = 'http://localhost:3000/api/drinks';
const DRINK = `${DRINKS}/:id`;

export const apiHandlers = [
  http.get(DRINKS, callApi),
  http.post(DRINKS, callApi),
  http.get(DRINK, callApi),
  http.put(DRINK, callApi),
  http.delete(DRINK, callApi),
  http.get(`${DRINK}/originalImage`, callApi),
  http.post(`${DRINK}/image`, callApi),
];
