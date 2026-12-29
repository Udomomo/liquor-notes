import { cleanup } from '@testing-library/react';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { apiHandlers } from './support/api';
import { resetSupabaseRequests, supabaseHandlers } from './support/supabase';

// Next.js の実行環境がないと動かないモジュールを置き換える
vi.mock('next/link', async () => ({ default: (await import('./support/navigation')).Link }));
vi.mock('next/navigation', async () => ({
  useRouter: (await import('./support/navigation')).useRouter,
}));
vi.mock('next/headers', async () => ({ cookies: (await import('./support/request-context')).cookies }));

const server = setupServer(...apiHandlers, ...supabaseHandlers);

// 想定していない通信があればテストを失敗させる
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));

afterEach(() => {
  cleanup();
  resetSupabaseRequests();
  sessionStorage.clear();
});

afterAll(() => server.close());
