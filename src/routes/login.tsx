import { useState } from 'react';
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import TanStackHeader from '@/components/Header/TanStackHeader';
import Toast from '@/components/Toast/Toast';
import { supabaseBrowser } from '@/lib/supabase-browser';
import styles from '@/routes/login.module.css';

const LoginPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    setSubmitting(true);
    setErrorMessage(null);

    const { error } = await supabaseBrowser.auth.signInWithPassword({ email, password });
    if (error) {
      setErrorMessage('メールアドレスかパスワードが誤っています');
      setSubmitting(false);
      return;
    }

    // 一覧画面に切り替わるまで再度押せないよう、成功時は非活性のままにする
    await navigate({ to: '/' });
  };

  return (
    <>
      <TanStackHeader variant="auth" />

      {errorMessage && (
        <Toast message={errorMessage} onClose={() => setErrorMessage(null)} />
      )}

      <main className={styles.main}>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="email">
              メールアドレス
            </label>
            <input
              type="email"
              id="email"
              name="email"
              className={styles.input}
              placeholder="example@email.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="password">
              パスワード
            </label>
            <input
              type="password"
              id="password"
              name="password"
              className={styles.input}
              placeholder="パスワードを入力"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div className={styles.actions}>
            <button type="submit" className={styles.btnLogin} disabled={submitting}>
              {submitting ? 'ログイン中...' : 'ログイン'}
            </button>
          </div>

        </form>
      </main>
    </>
  );
};

export const Route = createFileRoute('/login')({
  // ログイン済みなら一覧画面に移動させる
  beforeLoad: async () => {
    const { data: { session } } = await supabaseBrowser.auth.getSession();
    if (session) throw redirect({ to: '/', replace: true });
  },
  component: LoginPage,
});
