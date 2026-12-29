import { handle } from '@hono/vercel';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase';
import { app } from '@/server/app';

// このファイルがある間は [[...route]] に GET が届かず 405 になるため、ここから Hono に渡す。
// POST を Hono に移したら、このファイルごと削除する。
export const GET = handle(app);

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const userId = user.id;

  const body = (await request.json()) as {
    name: string;
    rating: number;
    memo?: string;
    drunk_at: string;
  };

  const { data, error } = await supabase
    .from('drinks')
    .insert({
      user_id: userId,
      name: body.name,
      rating: body.rating,
      memo: body.memo || null,
      drunk_at: body.drunk_at,
    })
    .select('id')
    .single();

  if (error) {
    return NextResponse.json({ error: 'Failed to create drink' }, { status: 500 });
  }

  return NextResponse.json({ id: (data as { id: string }).id }, { status: 201 });
}
