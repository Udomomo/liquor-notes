import { createFileRoute } from '@tanstack/react-router';
import TanStackHeader from '@/components/Header/TanStackHeader';

// 一覧画面からリンクするための仮の画面。新規作成画面を作るときに置き換える（#31）
export const Route = createFileRoute('/_auth/drinks/new')({
  component: () => <TanStackHeader variant="page" title="記録作成" backHref="/" />,
});
