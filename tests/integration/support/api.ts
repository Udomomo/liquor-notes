import { http } from 'msw';
import * as drinksRoute from '@/app/api/drinks/route';
import * as drinkRoute from '@/app/api/drinks/[id]/route';
import * as originalImageRoute from '@/app/api/drinks/[id]/originalImage/route';
import { requestStorage } from './request-context';
import { sessionCookie } from './supabase';

// 画面から /api へのリクエストを、mock ではなく実際の API の処理に渡す。
// API を Hono に移したら、移したエンドポイントの渡し先を Hono アプリに変える。

// ブラウザが送るのと同じように、ログイン済みの cookie を付ける
const callApi = (request: Request, handler: (request: Request) => Promise<Response>) => {
  const headers = new Headers(request.headers);
  headers.set('cookie', sessionCookie);
  const apiRequest = new Request(request, { headers });
  return requestStorage.run(apiRequest, () => handler(apiRequest));
};

const DRINKS = 'http://localhost:3000/api/drinks';
const DRINK = `${DRINKS}/:id`;

const toContext = (params: { id: string }) => ({ params: Promise.resolve(params) });

export const apiHandlers = [
  http.get(DRINKS, ({ request }) => callApi(request, () => drinksRoute.GET())),
  http.post(DRINKS, ({ request }) => callApi(request, (r) => drinksRoute.POST(r))),
  http.get<{ id: string }>(DRINK, ({ request, params }) =>
    callApi(request, (r) => drinkRoute.GET(r, toContext(params)))),
  http.put<{ id: string }>(DRINK, ({ request, params }) =>
    callApi(request, (r) => drinkRoute.PUT(r, toContext(params)))),
  http.delete<{ id: string }>(DRINK, ({ request, params }) =>
    callApi(request, (r) => drinkRoute.DELETE(r, toContext(params)))),
  http.get<{ id: string }>(`${DRINK}/originalImage`, ({ request, params }) =>
    callApi(request, (r) => originalImageRoute.GET(r, toContext(params)))),
];
