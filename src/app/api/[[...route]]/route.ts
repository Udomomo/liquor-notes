import { handle } from '@hono/vercel';
import { app } from '@/server/app';

// /api 以下のリクエストをすべて Hono が受ける
export const GET = handle(app);
export const POST = handle(app);
export const PUT = handle(app);
export const DELETE = handle(app);
