import { handle } from '@hono/vercel';
import { app } from '@/server/app';

// api/drinks などの具体的なルートが優先され、残りのリクエストを Hono が受ける
export const GET = handle(app);
export const POST = handle(app);
export const PUT = handle(app);
export const DELETE = handle(app);
