import path from 'node:path';
import { getRequestListener } from '@hono/node-server';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

// 環境変数名を変えるまでは、NEXT_PUBLIC_* も読めるようにする（#35）
const envPrefix = ['VITE_', 'NEXT_PUBLIC_'];

// 開発サーバーで /api 以下を Hono に渡す（本番では api/index.ts が受ける）
const honoDevServer = (): Plugin => ({
  name: 'hono-dev-server',
  configureServer: (server) => {
    server.middlewares.use('/api', async (req, res, next) => {
      try {
        // use() がパスから /api を取り除くため、元の URL に戻す
        req.url = req.originalUrl;
        const { app } = await server.ssrLoadModule('/src/server/app.ts');
        await getRequestListener(app.fetch)(req, res);
      } catch (error) {
        next(error);
      }
    });
  },
});

export default defineConfig(({ mode }) => {
  // API は process.env から接続先を読むため、開発サーバーでも .env.local の値を渡す
  Object.assign(process.env, loadEnv(mode, import.meta.dirname, envPrefix));

  return {
    plugins: [
      // react() より前に置く必要がある
      tanstackRouter({ target: 'react', autoCodeSplitting: true }),
      react(),
      honoDevServer(),
    ],
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, 'src') },
    },
    envPrefix,
    server: { port: 3000, strictPort: true },
  };
});
