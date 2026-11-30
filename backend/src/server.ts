import express from 'express';
import fs from 'fs';
import path from 'path';
import { createApp } from './app.js';
import { appConfig } from './config/appConfig.js';
import { db } from './config/database.js';
import { errorHandler } from './middleware/errorHandler.js';

async function startServer() {
  // Initialize MongoDB connection (when MONGODB_URI is set) or local persistence
  await db.init();

  const app = createApp({ attachErrorHandler: false });
  const PORT = appConfig.port;

  // Serve Frontend Client unless explicitly running in API-only mode
  if (!appConfig.apiOnly) {
    const distPath = appConfig.paths.frontendDistDir;
    const frontendRoot = appConfig.paths.frontendRoot;
    const hasDist = fs.existsSync(distPath) && fs.existsSync(path.resolve(distPath, 'index.html'));
    const isDevScript = process.env.npm_lifecycle_event === 'dev';
    const isProd = (process.env.NODE_ENV === 'production' || hasDist) && !isDevScript;

    if (isProd && hasDist) {
      app.use(express.static(distPath));
      app.use((req, res, next) => {
        if (req.method !== 'GET' || req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
          return next();
        }
        res.sendFile(path.resolve(distPath, 'index.html'));
      });
      console.log(`[REC REWA PORTAL] Serving production frontend from ${distPath}`);
    } else if (fs.existsSync(frontendRoot)) {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        root: frontendRoot,
        configFile: path.resolve(frontendRoot, 'vite.config.ts'),
        server: {
          middlewareMode: true,
          hmr: process.env.DISABLE_HMR !== 'true',
          watch: process.env.DISABLE_HMR === 'true' ? null : {},
        },
        appType: 'spa',
      });
      app.use(vite.middlewares);
      console.log('[REC REWA PORTAL] Mounted Vite development middleware for frontend/');
    }
  }

  // Final Centralized Error Handler
  app.use(errorHandler);

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[REC REWA PORTAL] Server listening on http://0.0.0.0:${PORT}`);
    console.log(`[REC REWA PORTAL] Health check available at http://localhost:${PORT}/api/health`);
  });

  server.on('error', (err: any) => {
    console.error('[REC REWA PORTAL] Server listen error:', err);
  });

  const gracefulShutdown = async (signal: string) => {
    console.log(`[REC REWA PORTAL] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await db.close();
      console.log('[REC REWA PORTAL] Server and database connections closed.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('[REC REWA PORTAL] Fatal startup error:', err);
  process.exit(1);
});
