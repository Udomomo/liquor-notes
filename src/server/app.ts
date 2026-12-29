import { Hono } from 'hono';

// Next.js に依存しない API アプリ
export const app = new Hono().basePath('/api');
