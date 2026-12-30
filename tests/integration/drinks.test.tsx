import { fireEvent, screen, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { renderRouter } from './support/router';
import {
  dassai,
  EMAIL,
  getSupabaseRequests,
  PASSWORD,
  USER_ID,
  yamazaki,
} from './support/supabase';

beforeEach(async () => {
  await supabaseBrowser.auth.signInWithPassword({ email: EMAIL, password: PASSWORD });
});

afterEach(async () => {
  await supabaseBrowser.auth.signOut();
});

const expectListPage = async (router: ReturnType<typeof renderRouter>) => {
  expect(await screen.findByRole('heading', { name: yamazaki.name })).toBeTruthy();
  expect(screen.getByRole('heading', { name: dassai.name })).toBeTruthy();
  expect(screen.getByRole('searchbox', { name: 'お酒の名前で検索' })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/');
};

const findNameInput = () => screen.findByRole<HTMLInputElement>('textbox', { name: /お酒の名前/ });

const openYamazakiEditPage = async (user: UserEvent) => {
  const router = renderRouter('/');
  const heading = await screen.findByRole('heading', { name: yamazaki.name });
  const card = heading.closest('article')!;
  await user.click(within(card).getByRole('link', { name: '編集' }));
  return router;
};

test('一覧画面に検索欄とレビューのタイトルが表示される', async () => {
  const router = renderRouter('/');

  await expectListPage(router);
  const requests = getSupabaseRequests('GET');
  expect(requests).toHaveLength(1);
  expect(requests[0].query).toMatchObject({
    user_id: `eq.${USER_ID}`,
    archived: 'eq.false',
    order: 'drunk_at.desc',
  });
});

test('レビューを新規作成すると、一覧画面に遷移する', async () => {
  const user = userEvent.setup();
  const router = renderRouter('/');
  await user.click(await screen.findByRole('link', { name: '＋ 新規' }));

  await user.type(await findNameInput(), '響 JAPANESE HARMONY');
  fireEvent.change(screen.getByRole('slider', { name: '評価' }), { target: { value: '9.2' } });
  fireEvent.change(screen.getByLabelText(/飲んだ日付/), { target: { value: '2026-03-01' } });
  await user.type(screen.getByRole('textbox', { name: '感想メモ' }), 'まろやか');
  await user.click(screen.getByRole('button', { name: '保存する' }));

  await expectListPage(router);
  const requests = getSupabaseRequests('POST');
  expect(requests).toHaveLength(1);
  expect(requests[0].body).toEqual({
    user_id: USER_ID,
    name: '響 JAPANESE HARMONY',
    rating: 9.2,
    memo: 'まろやか',
    drunk_at: '2026-03-01',
  });
});

test('レビューを編集すると、一覧画面に遷移する', async () => {
  const user = userEvent.setup();
  const router = await openYamazakiEditPage(user);

  const nameInput = await findNameInput();
  expect(nameInput.value).toBe(yamazaki.name);
  expect(getSupabaseRequests('GET').at(-1)?.query).toMatchObject({
    id: `eq.${yamazaki.id}`,
    user_id: `eq.${USER_ID}`,
  });

  await user.clear(nameInput);
  await user.type(nameInput, '山崎18年');
  await user.click(screen.getByRole('button', { name: '保存する' }));

  await expectListPage(router);
  const requests = getSupabaseRequests('PATCH');
  expect(requests).toHaveLength(1);
  expect(requests[0].query).toMatchObject({
    id: `eq.${yamazaki.id}`,
    user_id: `eq.${USER_ID}`,
  });
  expect(requests[0].body).toEqual({
    name: '山崎18年',
    rating: yamazaki.rating,
    memo: yamazaki.memo,
    drunk_at: yamazaki.drunk_at,
    updated_at: expect.any(String),
  });
});

test('レビューを削除すると、一覧画面に遷移する', async () => {
  const user = userEvent.setup();
  const router = await openYamazakiEditPage(user);
  await findNameInput();

  await user.click(screen.getByRole('button', { name: '削除' }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('本当に削除してよろしいですか？')).toBeTruthy();
  await user.click(within(dialog).getByRole('button', { name: '削除' }));

  await expectListPage(router);
  const requests = getSupabaseRequests('PATCH');
  expect(requests).toHaveLength(1);
  expect(requests[0].query).toMatchObject({
    id: `eq.${yamazaki.id}`,
    user_id: `eq.${USER_ID}`,
  });
  expect(requests[0].body).toEqual({ archived: true });
  expect(getSupabaseRequests('DELETE')).toHaveLength(0);
});

test('存在しないレビューの更新と削除は 404 になる', async () => {
  const url = '/api/drinks/00000000-0000-4000-8000-0000000000ff';
  const updated = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '響', rating: 9, drunk_at: '2026-03-01' }),
  });
  const deleted = await fetch(url, { method: 'DELETE' });

  expect(updated.status).toBe(404);
  expect(deleted.status).toBe(404);
});

test.each([
  ['空', { name: '' }],
  ['空白だけ', { name: ' 　' }],
  ['未指定', {}],
])('お酒の名前が%sの作成と更新は 400 になる', async (_, nameField) => {
  const headers = { 'Content-Type': 'application/json' };
  const body = JSON.stringify({ ...nameField, rating: 9, drunk_at: '2026-03-01' });
  const created = await fetch('/api/drinks', { method: 'POST', headers, body });
  const updated = await fetch(`/api/drinks/${yamazaki.id}`, { method: 'PUT', headers, body });

  expect(created.status).toBe(400);
  expect(updated.status).toBe(400);
  expect(getSupabaseRequests('POST')).toHaveLength(0);
  expect(getSupabaseRequests('PATCH')).toHaveLength(0);
});

test('一覧画面でサムネイルをクリックすると、元画像が表示される', async () => {
  const user = userEvent.setup();
  const router = renderRouter('/');
  await user.click(
    await screen.findByRole('button', { name: `${dassai.name}の写真を拡大表示` }),
  );

  const dialog = await screen.findByRole('dialog', { name: dassai.name });
  const image = await within(dialog).findByAltText<HTMLImageElement>(dassai.name);
  expect(image.src).toBe(
    `http://supabase.test/storage/v1/object/sign/liquor-notes/${USER_ID}/00000000-0000-4000-8000-0000000000b1.png?expiresIn=60`,
  );
  // jsdom は画像を読み込まないため、読み込み完了を手動で通知する
  fireEvent.load(image);
  expect(within(dialog).getByRole('img', { name: dassai.name })).toBeTruthy();
  expect(within(dialog).queryByRole('status', { name: '読み込み中' })).toBeNull();

  expect(getSupabaseRequests('GET').at(-1)?.query).toMatchObject({
    id: `eq.${dassai.id}`,
    user_id: `eq.${USER_ID}`,
    archived: 'eq.false',
  });
});
