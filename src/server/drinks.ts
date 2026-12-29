import { Hono } from 'hono';
import { requireAuth } from '@/server/auth';

// /api/drinks 以下の API
export const drinks = new Hono()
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

    // image_path はサムネイルのファイル名（<uuid>.<ext>.webp）なので、末尾の .webp を除くと元画像のファイル名になる
    const originalFileName = imagePath.endsWith('.webp')
      ? imagePath.slice(0, -'.webp'.length)
      : imagePath;

    const { data: signed, error: signError } = await supabase.storage
      .from('liquor-notes')
      .createSignedUrl(`${user.id}/${originalFileName}`, 60);

    if (signError || !signed?.signedUrl) {
      return c.json({ error: 'Failed to create signed URL' }, 500);
    }

    return c.json({ originalImageUrl: signed.signedUrl });
  });
