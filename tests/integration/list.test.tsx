import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { renderRouter } from './support/router';
import { dassai, EMAIL, getSupabaseRequests, PASSWORD, yamazaki } from './support/supabase';

beforeEach(async () => {
  await supabaseBrowser.auth.signInWithPassword({ email: EMAIL, password: PASSWORD });
});

afterEach(async () => {
  await supabaseBrowser.auth.signOut();
});

const findCardTitle = (name: string) => screen.findByRole('heading', { name });
const queryCardTitle = (name: string) => screen.queryByRole('heading', { name });

test.each(['/', '/drinks/new', `/drinks/${yamazaki.id}/edit`])(
  '未ログインで %s を開くと /login に移動する',
  async (path) => {
    await supabaseBrowser.auth.signOut();

    const router = renderRouter(path);

    expect(await screen.findByLabelText('メールアドレス')).toBeTruthy();
    expect(router.state.location.pathname).toBe('/login');
    expect(getSupabaseRequests('GET')).toHaveLength(0);
  },
);

test('名前と評価でレビューを絞り込める', async () => {
  const user = userEvent.setup();
  renderRouter('/');
  await findCardTitle(yamazaki.name);
  expect(queryCardTitle(dassai.name)).toBeTruthy();

  const searchBox = screen.getByRole('searchbox', { name: 'お酒の名前で検索' });
  await user.type(searchBox, '山崎');
  expect(queryCardTitle(yamazaki.name)).toBeTruthy();
  expect(queryCardTitle(dassai.name)).toBeNull();

  await user.clear(searchBox);
  await user.selectOptions(screen.getByRole('combobox', { name: '評価でフィルタ' }), '9');
  expect(queryCardTitle(yamazaki.name)).toBeNull();
  expect(queryCardTitle(dassai.name)).toBeTruthy();
});

test('サムネイルをクリックすると、元画像が表示される', async () => {
  const user = userEvent.setup();
  renderRouter('/');
  await user.click(
    await screen.findByRole('button', { name: `${dassai.name}の写真を拡大表示` }),
  );

  const dialog = await screen.findByRole('dialog', { name: dassai.name });
  // jsdom は画像を読み込まないため、読み込み完了を手動で通知する
  fireEvent.load(await within(dialog).findByAltText(dassai.name));
  expect(within(dialog).getByRole('img', { name: dassai.name })).toBeTruthy();

  await user.click(within(dialog).getByRole('button', { name: '閉じる' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('新規作成と編集のリンクから、それぞれの画面に移動する', async () => {
  const user = userEvent.setup();
  const router = renderRouter('/');

  await user.click(await screen.findByRole('link', { name: '＋ 新規' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/drinks/new'));

  await user.click(await screen.findByRole('link', { name: '戻る' }));
  const card = (await findCardTitle(yamazaki.name)).closest('article')!;
  await user.click(within(card).getByRole('link', { name: '編集' }));
  await waitFor(() =>
    expect(router.state.location.pathname).toBe(`/drinks/${yamazaki.id}/edit`));
});
