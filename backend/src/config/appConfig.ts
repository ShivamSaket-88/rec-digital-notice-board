import crypto from 'crypto';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

function resolveProjectRoot(): string {
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, 'backend', 'package.json'))) {
    return cwd;
  }
  const parent = path.resolve(cwd, '..');
  if (fs.existsSync(path.join(parent, 'backend', 'package.json'))) {
    return parent;
  }
  return cwd;
}

const projectRoot = resolveProjectRoot();
const backendRoot = fs.existsSync(path.join(projectRoot, 'backend', 'package.json'))
  ? path.join(projectRoot, 'backend')
  : projectRoot;
const frontendRoot = path.join(projectRoot, 'frontend');

// Load local git-ignored .env files if present (process.env / platform secrets take precedence)
const backendEnvPath = path.join(backendRoot, '.env');
const rootEnvPath = path.join(projectRoot, '.env');
if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
}
if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

const apiOnly = process.env.API_ONLY === 'true';
const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

const stripQuotes = (value?: string): string =>
  (value || '').trim().replace(/^["']+|["']+$/g, '').trim();

const sanitizeMongoDbName = (raw?: string): string => {
  const cleaned = stripQuotes(raw)
    .replace(/[/\\.\s"$*<>:|?]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return cleaned || 'rec_rewa_notice_board';
};

export const appConfig = {
  env: process.env.NODE_ENV || 'development',
  apiOnly,
  port: Number(process.env.PORT) || (apiOnly ? 5000 : 3000),
  jwtSecret: stripQuotes(process.env.JWT_SECRET) || ephemeralJwtSecret,
  jwtExpiresIn: stripQuotes(process.env.JWT_EXPIRES_IN) || '7d',

  paths: {
    projectRoot,
    backendRoot,
    frontendRoot,
    frontendDistDir: path.join(frontendRoot, 'dist'),
    storageDir: path.join(backendRoot, 'storage'),
    dataFile: process.env.DATA_FILE_PATH
      ? path.resolve(projectRoot, process.env.DATA_FILE_PATH)
      : path.join(backendRoot, 'storage', 'rec_portal_data.json'),
    legacyUploadsDir: path.join(backendRoot, 'storage', 'uploads'),
    schemaFile: path.join(backendRoot, 'database', 'schema.sql'),
  },

  // MongoDB Atlas configuration (read strictly from server-side process.env; never logged or sent to client)
  mongodb: {
    clusterName: stripQuotes(process.env.MONGODB_CLUSTER_NAME) || 'RECnoticeboard',
    dbName: sanitizeMongoDbName(process.env.MONGODB_DB_NAME),
    uri: stripQuotes(process.env.MONGODB_URI),
    isConfigured: Boolean(stripQuotes(process.env.MONGODB_URI)),
  },

  // Database configuration (supports local and AWS RDS MySQL)
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    name: process.env.DB_NAME || 'rec_rewa_notice_board',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
  },

  // Attachment hosting provider (external links only; no binary files stored on server or in MongoDB)
  attachments: {
    provider: 'basepic' as const,
    baseUrl: 'https://basepic.com/',
  },

  // Security & CORS allowlist (comma-separated origins in CORS_ORIGIN; empty = same-origin only)
  corsOrigins: (process.env.CORS_ORIGIN || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(origin => origin.length > 0 && origin !== '*'),
};
