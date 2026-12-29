import { handle } from '@hono/vercel';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase';
import { app } from '@/server/app';
import { toDrink, type DrinkRow } from '@/server/toDrink';

type RouteParams = { params: Promise<{ id: string }> };

// このファイルがある間は [[...route]] に GET が届かず 405 になるため、ここから Hono に渡す。
// PUT と DELETE を Hono に移したら、このファイルごと削除する。
export const GET = handle(app);

export async function PUT(request: Request, { params }: RouteParams) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const userId = user.id;

  const [{ id }, body] = await Promise.all([
    params,
    request.json() as Promise<{
      name: string;
      rating: number;
      memo?: string;
      drunk_at: string;
    }>,
  ]);

  const { data, error } = await supabase
    .from('drinks')
    .update({
      name: body.name,
      rating: body.rating,
      memo: body.memo || null,
      drunk_at: body.drunk_at,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('user_id', userId)
    .select('id, name, rating, memo, image_path, drunk_at')
    .single();

  if (error || !data) {
    return NextResponse.json({ error: 'Failed to update drink' }, { status: 500 });
  }

  return NextResponse.json(toDrink(data as DrinkRow));
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const userId = user.id;

  const { id } = await params;

  const { error } = await supabase
    .from('drinks')
    .update({ archived: true })
    .eq('id', id)
    .eq('user_id', userId);

  if (error) {
    return NextResponse.json({ error: 'Failed to delete drink' }, { status: 500 });
  }

  return new NextResponse(null, { status: 204 });
}
