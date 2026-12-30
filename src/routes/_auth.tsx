import { createFileRoute, redirect } from '@tanstack/react-router';
import { supabaseBrowser } from '@/lib/supabase-browser';

// ログインが必要な画面の親ルート。画面を切り替えるための確認で、本当の認証は API 側で行う
export const Route = createFileRoute('/_auth')({
  beforeLoad: async () => {
    const { data: { session } } = await supabaseBrowser.auth.getSession();
    if (!session) throw redirect({ to: '/login', replace: true });
  },
});
