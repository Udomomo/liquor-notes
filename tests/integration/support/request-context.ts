import { AsyncLocalStorage } from 'node:async_hooks';

// API が処理中のリクエスト
export const requestStorage = new AsyncLocalStorage<Request>();

// next/headers の cookies() の代わり
export const cookies = async () => {
  const header = requestStorage.getStore()?.headers.get('cookie') ?? '';
  return {
    getAll: () =>
      header.split('; ').map((pair) => {
        const index = pair.indexOf('=');
        return { name: pair.slice(0, index), value: pair.slice(index + 1) };
      }),
    set: () => {},
  };
};
