import { createFileRoute } from '@tanstack/react-router';
import TanStackHeader from '@/components/Header/TanStackHeader';

// ログアウトだけができる仮の画面。一覧画面を _auth/index.tsx に作るときに削除する（#30）
export const Route = createFileRoute('/')({
  component: () => <TanStackHeader variant="site" />,
});
