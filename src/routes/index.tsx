import { createFileRoute } from '@tanstack/react-router';

// 仮の空画面。一覧画面を _auth/index.tsx に作るときに削除する（#30）
export const Route = createFileRoute('/')({
  component: () => null,
});
