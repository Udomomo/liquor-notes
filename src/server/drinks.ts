import { Hono } from 'hono';
import { requireAuth } from './auth.ts';
import { uploadImage } from './upload-image.ts';
import { toDrink, type DrinkRow } from './toDrink.ts';

// image_path はサムネイルのファイル名（<uuid>.<ext>.webp）なので、末尾の .webp を除くと元画像のファイル名になる
const toOriginalFileName = (imagePath: string) =>
  imagePath.endsWith('.webp') ? imagePath.slice(0, -'.webp'.length) : imagePath;

// 空白だけの名前も空とみなす。リクエストの値なので、文字列でない場合も考慮する
const isBlankName = (name: unknown) => typeof name !== 'string' || name.trim() === '';

// /api/drinks 以下の API
export const drinks = new Hono()
  .get('/', requireAuth, async (c) => {
    const { supabase, user } = c.var;

    const { data, error } = await supabase
      .from('drinks')
      .select('id, name, rating, memo, image_path, drunk_at')
      .eq('user_id', user.id)
      .eq('archived', false)
      .order('drunk_at', { ascending: false });

    if (error) {
      return c.json({ error: 'Failed to fetch drinks' }, 500);
    }

    const rows = data as DrinkRow[];

    const paths = rows
      .filter((row) => row.image_path)
      .map((row) => `${user.id}/${row.image_path}`);

    const signedUrlMap: Record<string, string> = {};
    if (paths.length > 0) {
      const { data: signedUrls } = await supabase.storage
        .from('liquor-notes-thumbnail')
        .createSignedUrls(paths, 60);

      for (const item of signedUrls ?? []) {
        if (item.signedUrl && item.path) {
          signedUrlMap[item.path.replace(`${user.id}/`, '')] = item.signedUrl;
        }
      }
    }

    return c.json(
      rows.map((row) => ({
        ...toDrink(row),
        thumbnailUrl: row.image_path ? signedUrlMap[row.image_path] : undefined,
      })),
    );
  })
  .post('/', requireAuth, async (c) => {
    const { supabase, user } = c.var;

    const body = await c.req.json<{
      name: string;
      rating: number;
      memo?: string;
      drunk_at: string;
    }>();

    if (isBlankName(body.name)) {
      return c.json({ error: 'Name is required' }, 400);
    }

    const { data, error } = await supabase
      .from('drinks')
      .insert({
        user_id: user.id,
        name: body.name,
        rating: body.rating,
        memo: body.memo || null,
        drunk_at: body.drunk_at,
      })
      .select('id')
      .single();

    if (error) {
      return c.json({ error: 'Failed to create drink' }, 500);
    }

    return c.json({ id: (data as { id: string }).id }, 201);
  })
  .get('/:id', requireAuth, async (c) => {
    const { supabase, user } = c.var;

    const { data, error } = await supabase
      .from('drinks')
      .select('id, name, rating, memo, image_path, drunk_at')
      .eq('id', c.req.param('id'))
      .eq('user_id', user.id)
      .single();

    if (error || !data) {
      return c.json({ error: 'Drink not found' }, 404);
    }

    const row = data as DrinkRow;
    const originalFileName = row.image_path ? toOriginalFileName(row.image_path) : undefined;
    const signedUrl = originalFileName
      ? (await supabase.storage
          .from('liquor-notes')
          .createSignedUrl(`${user.id}/${originalFileName}`, 60)).data?.signedUrl
      : undefined;

    return c.json({ ...toDrink(row), thumbnailUrl: signedUrl });
  })
  .put('/:id', requireAuth, async (c) => {
    const { supabase, user } = c.var;

    const body = await c.req.json<{
      name: string;
      rating: number;
      memo?: string;
      drunk_at: string;
    }>();

    if (isBlankName(body.name)) {
      return c.json({ error: 'Name is required' }, 400);
    }

    const { data, error } = await supabase
      .from('drinks')
      .update({
        name: body.name,
        rating: body.rating,
        memo: body.memo || null,
        drunk_at: body.drunk_at,
        updated_at: new Date().toISOString(),
      })
      .eq('id', c.req.param('id'))
      .eq('user_id', user.id)
      .select('id, name, rating, memo, image_path, drunk_at')
      .maybeSingle();

    if (error) {
      return c.json({ error: 'Failed to update drink' }, 500);
    }
    if (!data) {
      return c.json({ error: 'Drink not found' }, 404);
    }

    return c.json(toDrink(data as DrinkRow));
  })
  .delete('/:id', requireAuth, async (c) => {
    const { supabase, user } = c.var;

    // 該当するレビューがあったかを判定するため、更新した行の id を受け取る
    const { data, error } = await supabase
      .from('drinks')
      .update({ archived: true })
      .eq('id', c.req.param('id'))
      .eq('user_id', user.id)
      .select('id')
      .maybeSingle();

    if (error) {
      return c.json({ error: 'Failed to delete drink' }, 500);
    }
    if (!data) {
      return c.json({ error: 'Drink not found' }, 404);
    }

    return c.body(null, 204);
  })
  .get('/:id/originalImage', requireAuth, async (c) => {
    const { supabase, user } = c.var;

    const { data, error } = await supabase
      .from('drinks')
      .select('image_path')
      .eq('id', c.req.param('id'))
      .eq('user_id', user.id)
      .eq('archived', false)
      .single();

    const imagePath = (data as { image_path: string | null } | null)?.image_path;
    if (error || !imagePath) {
      return c.json({ error: 'Image not found' }, 404);
    }

    const { data: signed, error: signError } = await supabase.storage
      .from('liquor-notes')
      .createSignedUrl(`${user.id}/${toOriginalFileName(imagePath)}`, 60);

    if (signError || !signed?.signedUrl) {
      return c.json({ error: 'Failed to create signed URL' }, 500);
    }

    return c.json({ originalImageUrl: signed.signedUrl });
  })
  .post('/:id/image', requireAuth, async (c) => {
    const { supabase, user } = c.var;
    const id = c.req.param('id');

    // レビューの所有者確認
    const { data: drink, error: fetchError } = await supabase
      .from('drinks')
      .select('id')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (fetchError || !drink) {
      return c.json({ error: 'Drink not found' }, 404);
    }

    const formData = await c.req.formData();
    const imageFile = formData.get('image') as File | null;

    if (!imageFile || imageFile.size === 0) {
      return c.json({ error: 'Image is required' }, 400);
    }

    let imagePath: string;
    try {
      const result = await uploadImage(supabase, user.id, imageFile);
      imagePath = result.imagePath;
    } catch (err) {
      const e = err as { message: string; status?: 400 | 500 };
      return c.json({ error: e.message }, e.status ?? 500);
    }

    const { error: updateError } = await supabase
      .from('drinks')
      .update({ image_path: imagePath, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', user.id);

    if (updateError) {
      return c.json({ error: 'Failed to update drink' }, 500);
    }

    return c.json({});
  });
