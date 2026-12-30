import { useState, useEffect } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import Header from '@/components/Header/Header';
import ImageUploader from '@/components/ImageUploader/ImageUploader';
import RatingInput from '@/components/RatingInput/RatingInput';
import Toast from '@/components/Toast/Toast';
import ConfirmDialog from '@/components/ConfirmDialog/ConfirmDialog';
import styles from '@/routes/_auth/drinks/$id.edit.module.css';

const DrinkEditPage = () => {
  const { id } = Route.useParams();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [rating, setRating] = useState(7.5);
  const [drunkAt, setDrunkAt] = useState('');
  const [memo, setMemo] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [currentThumbnailUrl, setCurrentThumbnailUrl] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/drinks/${id}`)
      .then((res) => {
        if (res.status === 401) throw new Error('Unauthorized');
        if (!res.ok) throw new Error('Not found');
        return res.json();
      })
      .then((drink) => {
        setName(drink.name);
        setRating(drink.rating);
        setDrunkAt(drink.drunkAt.replaceAll('/', '-'));
        setMemo(drink.memo ?? '');
        setCurrentThumbnailUrl(drink.thumbnailUrl);
      })
      .catch((err: Error) =>
        setErrorMessage(err.message === 'Unauthorized' ? 'レビューの取得に失敗しました' : 'データの取得に失敗しました。')
      )
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (name.trim() === '') {
      setErrorMessage('お酒の名前を入力してください');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/drinks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, rating, memo: memo || undefined, drunk_at: drunkAt }),
      });

      if (res.status === 401) {
        setErrorMessage('レビューの取得に失敗しました');
        return;
      }
      if (!res.ok) throw new Error('Failed to update');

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

      await navigate({ to: '/' });
    } catch {
      setErrorMessage('保存に失敗しました。もう一度お試しください。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setShowDialog(false);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/drinks/${id}`, { method: 'DELETE' });

      if (res.status === 401) {
        setErrorMessage('レビューの取得に失敗しました');
        return;
      }
      if (!res.ok) throw new Error('Failed to delete');

      await navigate({ to: '/' });
    } catch {
      setErrorMessage('削除に失敗しました。もう一度お試しください。');
    }
  };

  return (
    <>
      <Header variant="page" title="記録編集" backHref="/" />

      <main className={styles.main}>
        <div className={styles.deleteRow}>
          <button type="button" className={styles.btnDelete} onClick={() => setShowDialog(true)}>
            削除
          </button>
        </div>

        {loading ? (
          <p className={styles.loadingText}>読み込み中...</p>
        ) : (
          <form className={styles.form} onSubmit={handleSubmit} noValidate>

            <ImageUploader onChange={setImageFile} initialUrl={currentThumbnailUrl} />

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
                value={name}
                onChange={(e) => setName(e.target.value)}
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
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
              />
            </div>

            <div className={styles.actions}>
              <button type="submit" className={styles.btnSave} disabled={submitting}>
                {submitting ? '保存中...' : '保存する'}
              </button>
            </div>

          </form>
        )}
      </main>

      {showDialog && (
        <ConfirmDialog
          message="本当に削除してよろしいですか？"
          onCancel={() => setShowDialog(false)}
          onConfirm={handleDelete}
        />
      )}

      {errorMessage && (
        <Toast message={errorMessage} onClose={() => setErrorMessage(null)} />
      )}
    </>
  );
};

export const Route = createFileRoute('/_auth/drinks/$id/edit')({
  component: DrinkEditPage,
});
