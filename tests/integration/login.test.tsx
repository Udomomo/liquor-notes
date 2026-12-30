import { screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { renderRouter } from './support/router';
import { EMAIL, PASSWORD } from './support/supabase';

afterEach(async () => {
  await supabaseBrowser.auth.signOut();
});

const submitLogin = async (user: UserEvent, password: string) => {
  await user.type(await screen.findByLabelText('メールアドレス'), EMAIL);
  await user.type(screen.getByLabelText('パスワード'), password);
  await user.click(screen.getByRole('button', { name: 'ログイン' }));
};

test('ログインすると / に移動し、ログアウトすると /login に戻る', async () => {
  const user = userEvent.setup();
  const router = renderRouter('/login');

  await submitLogin(user, PASSWORD);
  const logoutButton = await screen.findByRole('button', { name: 'ログアウト' });
  expect(router.state.location.pathname).toBe('/');

  await user.click(logoutButton);
  expect(await screen.findByLabelText('メールアドレス')).toBeTruthy();
  expect(router.state.location.pathname).toBe('/login');
});

test('パスワードが誤っていると、エラーを表示してログイン画面に留まる', async () => {
  const user = userEvent.setup();
  const router = renderRouter('/login');

  await submitLogin(user, 'wrong-password');

  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe('メールアドレスかパスワードが誤っています');
  expect(router.state.location.pathname).toBe('/login');
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'ログイン' }).disabled).toBe(false);
});

test('ログイン済みで /login を開くと / に移動する', async () => {
  await supabaseBrowser.auth.signInWithPassword({ email: EMAIL, password: PASSWORD });

  const router = renderRouter('/login');

  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(await screen.findByRole('button', { name: 'ログアウト' })).toBeTruthy();
});
