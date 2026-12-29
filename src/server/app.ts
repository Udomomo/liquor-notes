import { Hono } from 'hono';
import { drinks } from '@/server/drinks';

// Next.js に依存しない API アプリ
export const app = new Hono()
  .basePath('/api')
  .route('/drinks', drinks);
