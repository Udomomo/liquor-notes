import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { renderRouter } from './support/router';
import { EMAIL, getSupabaseRequests, PASSWORD, USER_ID, yamazaki } from './support/supabase';

beforeEach(async () => {
  await supabaseBrowser.auth.signInWithPassword({ email: EMAIL, password: PASSWORD });
});

afterEach(async () => {
  await supabaseBrowser.auth.signOut();
});

const EDIT_PATH = `/drinks/${yamazaki.id}/edit`;

const findNameInput = () => screen.findByRole<HTMLInputElement>('textbox', { name: /お酒の名前/ });

const expectListPage = async (router: ReturnType<typeof renderRouter>) => {
  expect(await screen.findByRole('searchbox', { name: 'お酒の名前で検索' })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/');
};

test('既存の値が表示され、更新すると一覧画面に移動する', async () => {
  const user = userEvent.setup();
  const router = renderRouter(EDIT_PATH);

  const nameInput = await findNameInput();
  expect(nameInput.value).toBe(yamazaki.name);
  expect(screen.getByRole<HTMLInputElement>('slider', { name: '評価' }).value).toBe(
    String(yamazaki.rating),
  );
  expect(screen.getByLabelText<HTMLInputElement>(/飲んだ日付/).value).toBe(yamazaki.drunk_at);
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: '感想メモ' }).value).toBe(
    yamazaki.memo,
  );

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

test.each([
  ['空', ''],
  ['空白だけ', ' 　'],
])('お酒の名前を%sにすると、エラーを表示して保存しない', async (_, name) => {
  const user = userEvent.setup();
  const router = renderRouter(EDIT_PATH);

  const nameInput = await findNameInput();
  await user.clear(nameInput);
  if (name) await user.type(nameInput, name);
  await user.click(screen.getByRole('button', { name: '保存する' }));

  expect((await screen.findByRole('alert')).textContent).toBe('お酒の名前を入力してください');
  expect(router.state.location.pathname).toBe(EDIT_PATH);
  expect(getSupabaseRequests('PATCH')).toHaveLength(0);
});

test('確認ダイアログでキャンセルすると削除されず、削除を選ぶと一覧画面に移動する', async () => {
  const user = userEvent.setup();
  const router = renderRouter(EDIT_PATH);
  await findNameInput();

  await user.click(screen.getByRole('button', { name: '削除' }));
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'キャンセル' }),
  );
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(getSupabaseRequests('PATCH')).toHaveLength(0);

  await user.click(screen.getByRole('button', { name: '削除' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '削除' }));

  await expectListPage(router);
  const requests = getSupabaseRequests('PATCH');
  expect(requests).toHaveLength(1);
  expect(requests[0].query).toMatchObject({
    id: `eq.${yamazaki.id}`,
    user_id: `eq.${USER_ID}`,
  });
  expect(requests[0].body).toEqual({ archived: true });
});

test('存在しないレビューを開くと、エラーが表示される', async () => {
  const router = renderRouter('/drinks/00000000-0000-4000-8000-0000000000ff/edit');

  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toBe('データの取得に失敗しました。'));
  expect(router.state.location.pathname).toBe('/drinks/00000000-0000-4000-8000-0000000000ff/edit');
});
