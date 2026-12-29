import { useSyncExternalStore } from 'react';
import { render } from '@testing-library/react';
import DrinkListPage from '@/app/(main)/page';
import DrinkNewPage from '@/app/(main)/drinks/new/page';
import DrinkEditPage from '@/app/(main)/drinks/[id]/edit/page';
import { getCurrentPath, navigate, subscribe } from './navigation';

// Next.js のルーティングの代わりに、パスに応じてページを切り替える。

// use() が待機せずに値を読めるよう、解決済みの印を付けた Promise を渡す
const resolved = <T,>(value: T): Promise<T> =>
  Object.assign(Promise.resolve(value), { status: 'fulfilled', value });

const createEditPage = (id: string) => {
  const params = resolved({ id });
  return <DrinkEditPage key={id} params={params} />;
};

const editPages = new Map<string, ReturnType<typeof createEditPage>>();

const App = () => {
  const path = useSyncExternalStore(subscribe, getCurrentPath);

  if (path === '/') return <DrinkListPage />;
  if (path === '/drinks/new') return <DrinkNewPage />;

  const id = path.match(/^\/drinks\/([^/]+)\/edit$/)?.[1];
  if (!id) throw new Error(`未対応のパスです: ${path}`);
  if (!editPages.has(id)) editPages.set(id, createEditPage(id));
  return editPages.get(id);
};

export const renderApp = (path: string) => {
  navigate(path);
  return render(<App />);
};
