import { Hono } from 'hono';
import { drinks } from './drinks.ts';

// /api 以下の API アプリ。本番では api/index.ts、開発時は Vite の開発サーバーから呼び出す
export const app = new Hono()
  .basePath('/api')
  .route('/drinks', drinks);
