import { useState } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import Header from '@/components/Header/Header';
import ImageUploader from '@/components/ImageUploader/ImageUploader';
import RatingInput from '@/components/RatingInput/RatingInput';
import Toast from '@/components/Toast/Toast';
import styles from '@/routes/_auth/drinks/new.module.css';

const getTodayLocal = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const DrinkNewPage = () => {
  const navigate = useNavigate();
  const [rating, setRating] = useState(7.5);
  const [drunkAt, setDrunkAt] = useState(getTodayLocal);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = data.get('name') as string;

    if (name.trim() === '') {
      setErrorMessage('お酒の名前を入力してください');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/drinks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          rating,
          memo: (data.get('memo') as string) || undefined,
          drunk_at: data.get('drunk_at') as string,
        }),
      });

      if (res.status === 401) {
        setErrorMessage('レビューの取得に失敗しました');
        return;
      }
      if (!res.ok) {
        throw new Error('送信に失敗しました');
      }

      const { id } = (await res.json()) as { id: string };

      if (imageFile) {
        const imageData = new FormData();
        imageData.set('image', imageFile);
        const imageRes = await fetch(`/api/drinks/${id}/image`, {
          method: 'POST',
          body: imageData,
        });
        if (!imageRes.ok) {
          sessionStorage.setItem('flashError', '画像のアップロードに失敗しました');
        }
      }

      // 一覧画面に切り替わるまで再度押せないよう、移動の完了を待つ
      await navigate({ to: '/' });
    } catch {
      setErrorMessage('保存に失敗しました。もう一度お試しください。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Header variant="page" title="記録作成" backHref="/" />

      <main className={styles.main}>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>

          <ImageUploader onChange={setImageFile} />

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="name">
              お酒の名前
              <span className={styles.required} aria-label="必須">*</span>
            </label>
            <input
              type="text"
              id="name"
              name="name"
              className={styles.input}
              placeholder="例：山崎12年"
              required
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>
              評価
              <span className={styles.required} aria-label="必須">*</span>
            </label>
            <RatingInput value={rating} onChange={setRating} />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="drunk-at">
              飲んだ日付
              <span className={styles.required} aria-label="必須">*</span>
            </label>
            <input
              type="date"
              id="drunk-at"
              name="drunk_at"
              className={styles.input}
              value={drunkAt}
              onChange={(e) => setDrunkAt(e.target.value)}
              required
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="memo">
              感想メモ
            </label>
            <textarea
              id="memo"
              name="memo"
              className={`${styles.input} ${styles.textarea}`}
              rows={4}
              placeholder="香り、味、余韻など感じたことを..."
            />
          </div>

          <div className={styles.actions}>
            <button type="submit" className={styles.btnSave} disabled={submitting}>
              {submitting ? '保存中...' : '保存する'}
            </button>
          </div>

        </form>
      </main>

      {errorMessage && (
        <Toast message={errorMessage} onClose={() => setErrorMessage(null)} />
      )}
    </>
  );
};

export const Route = createFileRoute('/_auth/drinks/new')({
  component: DrinkNewPage,
});
