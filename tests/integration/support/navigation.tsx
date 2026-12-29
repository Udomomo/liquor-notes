import { type ComponentProps } from 'react';

// next/link と next/navigation の代わりに、現在のパスだけを管理する。
// 画面を TanStack Router に移したら、app.tsx とあわせて差し替える。

let currentPath = '/';
const listeners = new Set<() => void>();

export const navigate = (path: string) => {
  currentPath = path;
  listeners.forEach((listener) => listener());
};

export const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const getCurrentPath = () => currentPath;

const router = { push: navigate };
export const useRouter = () => router;

export const Link = ({ href, ...props }: ComponentProps<'a'> & { href: string }) => (
  <a
    {...props}
    href={href}
    onClick={(e) => {
      e.preventDefault();
      navigate(href);
    }}
  />
);
