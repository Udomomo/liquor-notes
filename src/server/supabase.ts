import { createServerClient, type CookieOptions } from '@supabase/ssr';
import type { Context } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';

// Hono は sameSite の真偽値を受け付けないため、同じ意味の値に変換する
const toSameSite = (sameSite: CookieOptions['sameSite']) => {
  if (sameSite === true) return 'strict';
  return sameSite || undefined;
};

export const createSupabaseServerClient = (c: Context) =>
  createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => Object.entries(getCookie(c)).map(([name, value]) => ({ name, value })),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) => {
            setCookie(c, name, value, {
              domain: options.domain,
              expires: options.expires,
              httpOnly: options.httpOnly,
              maxAge: options.maxAge,
              path: options.path,
              sameSite: toSameSite(options.sameSite),
              secure: options.secure,
            });
          });
        },
      },
    },
  );
