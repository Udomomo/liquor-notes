import { cleanup } from '@testing-library/react';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { apiHandlers } from './support/api';
import { resetSupabaseRequests, supabaseHandlers } from './support/supabase';

const server = setupServer(...apiHandlers, ...supabaseHandlers);

// 想定していない通信があればテストを失敗させる
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));

afterEach(() => {
  cleanup();
  resetSupabaseRequests();
  sessionStorage.clear();
});

afterAll(() => server.close());
