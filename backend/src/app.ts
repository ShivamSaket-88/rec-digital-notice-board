import express from 'express';
import fs from 'fs';
import cors from 'cors';
import helmet from 'helmet';
import { appConfig } from './config/appConfig.js';
import { db } from './config/database.js';
import { globalApiLimiter, loginAuthLimiter } from './middleware/rateLimiter.js';
import { errorHandler } from './middleware/errorHandler.js';
import apiRouter from './routes/index.js';

export interface CreateAppOptions {
  attachErrorHandler?: boolean;
}

export function createApp(options: CreateAppOptions = {}): express.Application {
  const { attachErrorHandler = true } = options;
  const app = express();

  // Trust first proxy hop (Nginx / AWS ALB / Cloud Run)
  app.set('trust proxy', 1);

  // Disable information disclosure headers
  app.disable('x-powered-by');

  // Strict CORS configuration (no wildcard '*' on authenticated endpoints)
  const allowedOrigins = new Set(appConfig.corsOrigins);
  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        // Allow same-origin / server-to-server requests with no Origin header
        if (!requestOrigin) {
          return callback(null, true);
        }
        // Allow explicitly configured origins
        if (allowedOrigins.has(requestOrigin)) {
          return callback(null, true);
        }
        // In local development, allow localhost dev ports
        if (
          appConfig.env !== 'production' &&
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(requestOrigin)
        ) {
          return callback(null, true);
        }
        // Allow same-origin requests when deployed behind Nginx or preview reverse proxy
        if (allowedOrigins.size === 0) {
          return callback(null, false);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    })
  );

  // Security Headers configured for Nginx, EC2, and reverse proxy environments
  app.use(
    helmet({
      frameguard: false,
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginOpenerPolicy: false,
    })
  );

  // Rate Limiting
  app.use('/api', globalApiLimiter);
  app.use('/api/auth/login', loginAuthLimiter);

  // Body parser
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Read-only fallback mount ONLY if legacy local uploads directory already exists (no new server uploads stored)
  const legacyUploadsDir = appConfig.paths.legacyUploadsDir;
  if (fs.existsSync(legacyUploadsDir)) {
    app.use(
      '/uploads',
      express.static(legacyUploadsDir, {
        setHeaders: (res, filePath) => {
          res.setHeader('X-Content-Type-Options', 'nosniff');
          if (filePath.endsWith('.pdf')) {
            res.setHeader('Content-Type', 'application/pdf');
          }
        },
      })
    );
  }

  // Health Check Endpoint (safe for AWS ALB / Nginx / PM2 probes; exposes zero secrets)
  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'healthy',
      system: 'REC Rewa Digital Notice Board',
      port: appConfig.port,
      mode: appConfig.env,
      database: db.getHealthInfo(),
      timestamp: new Date().toISOString(),
    });
  });

  // REST API Routes
  app.use('/api', apiRouter);

  // Centralized Error Handler
  if (attachErrorHandler) {
    app.use(errorHandler);
  }

  return app;
}
