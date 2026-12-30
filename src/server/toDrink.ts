import type { Drink } from '../types/index.ts';

// drinks テーブルから取得する列
export type DrinkRow = {
  id: string;
  name: string;
  rating: number;
  memo: string | null;
  image_path: string | null;
  drunk_at: string;
};

export const toDrink = (row: DrinkRow): Drink => ({
  id: row.id,
  name: row.name,
  rating: row.rating,
  memo: row.memo ?? undefined,
  thumbnailUrl: row.image_path ?? undefined,
  drunkAt: row.drunk_at.replaceAll('-', '/'),
});
