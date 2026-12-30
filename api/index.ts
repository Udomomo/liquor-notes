import { handle } from '@hono/vercel';
import { app } from '../src/server/app.ts';

// Vercel Functions の受け口。vercel.json の rewrite により、/api 以下のリクエストをすべて受ける
export const GET = handle(app);
export const POST = handle(app);
export const PUT = handle(app);
export const DELETE = handle(app);
