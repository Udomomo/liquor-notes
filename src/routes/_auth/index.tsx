import { useState, useEffect } from 'react';
import { Link, createFileRoute } from '@tanstack/react-router';
import TanStackHeader from '@/components/Header/TanStackHeader';
import TanStackDrinkCard from '@/components/DrinkCard/TanStackDrinkCard';
import SearchBar from '@/components/SearchBar/SearchBar';
import RatingFilter from '@/components/RatingFilter/RatingFilter';
import Toast from '@/components/Toast/Toast';
import ImageOverlay from '@/components/ImageOverlay/ImageOverlay';
import type { Drink } from '@/types';
import styles from '@/routes/_auth/index.module.css';

const DrinkListPage = () => {
  const [drinks, setDrinks] = useState<Drink[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [overlayDrink, setOverlayDrink] = useState<Drink | null>(null);

  useEffect(() => {
    const flashError = sessionStorage.getItem('flashError');
    if (flashError) {
      setErrorMessage(flashError);
      sessionStorage.removeItem('flashError');
    }

    fetch('/api/drinks')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch');
        return res.json();
      })
      .then((data: Drink[]) => setDrinks(data))
      .catch(() => setErrorMessage('レビューの取得に失敗しました'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = drinks.filter((d) => {
    const matchName = d.name.includes(search);
    const matchRating = ratingFilter === '' || d.rating >= Number(ratingFilter);
    return matchName && matchRating;
  });

  return (
    <>
      <TanStackHeader variant="site" />

      {errorMessage && (
        <Toast message={errorMessage} onClose={() => setErrorMessage(null)} />
      )}

      {overlayDrink && (
        <ImageOverlay
          key={overlayDrink.id}
          drinkId={overlayDrink.id}
          alt={overlayDrink.name}
          onClose={() => setOverlayDrink(null)}
          onError={(message) => {
            setOverlayDrink(null);
            setErrorMessage(message);
          }}
        />
      )}

      <div className={styles.toolbar}>
        <div className={styles.toolbarTop}>
          <SearchBar value={search} onChange={setSearch} />
        </div>
        <div className={styles.toolbarBottom}>
          <RatingFilter value={ratingFilter} onChange={setRatingFilter} />
          <Link to="/drinks/new" className={styles.btnNew}>
            ＋ 新規
          </Link>
        </div>
      </div>

      <main className={styles.main}>
        <div className={styles.list}>
          {loading ? (
            <p className={styles.status}>読み込み中...</p>
          ) : filtered.length === 0 ? (
            <p className={styles.status}>記録がありません</p>
          ) : (
            filtered.map((drink) => (
              <TanStackDrinkCard key={drink.id} drink={drink} onThumbnailClick={setOverlayDrink} />
            ))
          )}
        </div>
      </main>
    </>
  );
};

export const Route = createFileRoute('/_auth/')({
  component: DrinkListPage,
});
