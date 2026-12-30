import path from 'node:path';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// Next.js から移行するまでは、環境変数名を変えずに NEXT_PUBLIC_* も読めるようにする
const envPrefix = ['VITE_', 'NEXT_PUBLIC_'];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, envPrefix);

  return {
    plugins: [
      // react() より前に置く必要がある
      tanstackRouter({ target: 'react', autoCodeSplitting: true }),
      react(),
    ],
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, 'src') },
    },
    envPrefix,
    // Next.js と共有するコードが process.env で参照しているため、ビルド時に値へ置き換える
    define: {
      'process.env.NEXT_PUBLIC_SUPABASE_URL': JSON.stringify(env.NEXT_PUBLIC_SUPABASE_URL),
      'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': JSON.stringify(env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    },
    server: {
      // API は next dev（pnpm dev）で動かす
      proxy: { '/api': 'http://localhost:3000' },
      // 並行して動く Next.js の出力で画面が再読み込みされないようにする
      watch: { ignored: ['**/.next/**'] },
    },
  };
});
