import { createFileRoute } from '@tanstack/react-router';
import TanStackHeader from '@/components/Header/TanStackHeader';

// 一覧画面からリンクするための仮の画面。編集画面を作るときに置き換える（#32）
export const Route = createFileRoute('/_auth/drinks/$id/edit')({
  component: () => <TanStackHeader variant="page" title="記録編集" backHref="/" />,
});
