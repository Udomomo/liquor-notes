import { fireEvent, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import sharp from 'sharp';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { renderRouter } from './support/router';
import {
  EMAIL,
  getSupabaseRequests,
  getUploadedFiles,
  PASSWORD,
  USER_ID,
  yamazaki,
} from './support/supabase';
import { setupNodeFile } from './support/upload';

beforeEach(async () => {
  await setupNodeFile();
  await supabaseBrowser.auth.signInWithPassword({ email: EMAIL, password: PASSWORD });
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await supabaseBrowser.auth.signOut();
});

const findNameInput = () =>
  screen.findByRole<HTMLInputElement>('textbox', { name: /お酒の名前/ });
const findListPage = () => screen.findByRole('heading', { name: yamazaki.name });
const save = (user: UserEvent) => user.click(screen.getByRole('button', { name: '保存する' }));

const createPng = async () => {
  const buffer = await sharp({
    create: { width: 100, height: 100, channels: 3, background: '#9b7355' },
  }).png().toBuffer();
  return new File([new Uint8Array(buffer)], 'hibiki.png', { type: 'image/png' });
};

test('画像なしでレビューを作成すると、一覧画面に移動する', async () => {
  const user = userEvent.setup();
  const router = renderRouter('/drinks/new');

  await user.type(await findNameInput(), '響 JAPANESE HARMONY');
  fireEvent.change(screen.getByRole('slider', { name: '評価' }), { target: { value: '9.2' } });
  fireEvent.change(screen.getByLabelText(/飲んだ日付/), { target: { value: '2026-03-01' } });
  await user.type(screen.getByRole('textbox', { name: '感想メモ' }), 'まろやか');
  await save(user);

  expect(await findListPage()).toBeTruthy();
  expect(router.state.location.pathname).toBe('/');
  const requests = getSupabaseRequests('POST');
  expect(requests).toHaveLength(1);
  expect(requests[0].body).toEqual({
    user_id: USER_ID,
    name: '響 JAPANESE HARMONY',
    rating: 9.2,
    memo: 'まろやか',
    drunk_at: '2026-03-01',
  });
  expect(getUploadedFiles()).toHaveLength(0);
});

test('画像ありでレビューを作成すると、元画像とサムネイルが保存される', async () => {
  const user = userEvent.setup();
  const router = renderRouter('/drinks/new');

  await user.type(await findNameInput(), '響');
  await user.upload(screen.getByLabelText(/写真を選択/), await createPng());
  expect(screen.getByRole('img', { name: '選択した画像' })).toBeTruthy();
  await save(user);

  expect(await findListPage()).toBeTruthy();
  expect(router.state.location.pathname).toBe('/');
  expect(screen.queryByRole('alert')).toBeNull();

  const imagePath = expect.stringMatching(/^[0-9a-f-]{36}\.png\.webp$/);
  const updates = getSupabaseRequests('PATCH');
  expect(updates).toHaveLength(1);
  expect(updates[0].body).toEqual({ image_path: imagePath, updated_at: expect.any(String) });

  const thumbnailPath = `${USER_ID}/${(updates[0].body as { image_path: string }).image_path}`;
  expect(getUploadedFiles()).toEqual([
    {
      bucket: 'liquor-notes',
      path: thumbnailPath.replace(/\.webp$/, ''),
      contentType: 'image/png',
    },
    { bucket: 'liquor-notes-thumbnail', path: thumbnailPath, contentType: 'image/webp' },
  ]);
});

test('画像のアップロードに失敗すると、一覧画面でエラーを表示する', async () => {
  const user = userEvent.setup();
  const router = renderRouter('/drinks/new');

  await user.type(await findNameInput(), '響');
  // 対応していない形式の画像は API が拒否する
  const gif = new File(['GIF89a'], 'hibiki.gif', { type: 'image/gif' });
  await user.upload(screen.getByLabelText(/写真を選択/), gif);
  await save(user);

  expect((await screen.findByRole('alert')).textContent).toBe('画像のアップロードに失敗しました');
  expect(router.state.location.pathname).toBe('/');
  expect(getSupabaseRequests('POST')).toHaveLength(1);
  expect(getUploadedFiles()).toHaveLength(0);
});

test.each([
  ['空', ''],
  ['空白だけ', ' 　'],
])('お酒の名前が%sだと、エラーを表示して保存しない', async (_, name) => {
  const user = userEvent.setup();
  const router = renderRouter('/drinks/new');

  const nameInput = await findNameInput();
  if (name) await user.type(nameInput, name);
  await user.type(screen.getByRole('textbox', { name: '感想メモ' }), 'まろやか');
  await save(user);

  expect((await screen.findByRole('alert')).textContent).toBe('お酒の名前を入力してください');
  expect(router.state.location.pathname).toBe('/drinks/new');
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: '感想メモ' }).value)
    .toBe('まろやか');
  expect(getSupabaseRequests('POST')).toHaveLength(0);

  // 名前を入力すれば、そのまま保存できる
  await user.clear(nameInput);
  await user.type(nameInput, '響');
  await save(user);

  expect(await findListPage()).toBeTruthy();
  expect(getSupabaseRequests('POST')).toHaveLength(1);
});

test('レビューの作成に失敗すると、エラーを表示して入力内容を残す', async () => {
  const user = userEvent.setup();
  const router = renderRouter('/drinks/new');

  const nameInput = await findNameInput();
  await user.type(nameInput, '響');
  await user.clear(screen.getByLabelText(/飲んだ日付/));
  await save(user);

  expect((await screen.findByRole('alert')).textContent)
    .toBe('保存に失敗しました。もう一度お試しください。');
  expect(router.state.location.pathname).toBe('/drinks/new');
  expect(nameInput.value).toBe('響');
  expect(screen.getByRole<HTMLButtonElement>('button', { name: '保存する' }).disabled).toBe(false);
});
