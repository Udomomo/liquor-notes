import { Link, useNavigate, type LinkProps } from '@tanstack/react-router';
import { supabaseBrowser } from '@/lib/supabase-browser';
import styles from './Header.module.css';

// Header の TanStack Router 版。Next.js をやめるときに Header.tsx と置き換える（#33）
type TanStackHeaderProps =
  | { variant: 'site' }
  | { variant: 'auth' }
  | { variant: 'page'; title: string; backHref: LinkProps['to'] };

const TanStackHeader = (props: TanStackHeaderProps) => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabaseBrowser.auth.signOut();
    await navigate({ to: '/login' });
  };

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        {props.variant === 'site' ? (
          <>
            <h1 className={styles.logo}>liquor-notes</h1>
            <button className={styles.btnLogout} onClick={handleLogout}>ログアウト</button>
          </>
        ) : props.variant === 'auth' ? (
          <h1 className={styles.logo}>liquor-notes</h1>
        ) : (
          <>
            <Link to={props.backHref} className={styles.btnBack}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="15 18 9 12 15 6" />
              </svg>
              戻る
            </Link>
            <h1 className={styles.pageTitle}>{props.title}</h1>
            <span className={styles.spacer} aria-hidden="true" />
          </>
        )}
      </div>
    </header>
  );
};

export default TanStackHeader;
