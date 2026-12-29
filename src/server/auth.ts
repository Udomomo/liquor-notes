import type { SupabaseClient, User } from '@supabase/supabase-js';
import { createMiddleware } from 'hono/factory';
import { createSupabaseServerClient } from '@/server/supabase';

export type AuthEnv = {
  Variables: {
    supabase: SupabaseClient;
    user: User;
  };
};

// ログインを確認し、後続の処理で c.var.user と c.var.supabase を使えるようにする
export const requireAuth = createMiddleware<AuthEnv>(async (c, next) => {
  const supabase = createSupabaseServerClient(c);
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  c.set('supabase', supabase);
  c.set('user', user);
  await next();
});
