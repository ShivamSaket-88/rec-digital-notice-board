import { MongoClient, Db } from 'mongodb';
import { appConfig } from './appConfig.js';

let client: MongoClient | null = null;
let mongoDb: Db | null = null;
let connected = false;
let lastStatusMessage = '';

/**
 * Redacts credentials from any MongoDB connection error message before logging.
 */
function sanitizeMongoError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://<redacted>@');
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Normalizes a MongoDB connection URI by stripping accidental quotes/whitespace
 * around credentials (e.g. `user :pass@host`) and safely URL-encoding username/password.
 */
function buildCandidateUris(rawUri: string): string[] {
  const cleaned = rawUri.trim().replace(/^["']+|["']+$/g, '').trim();
  const schemeMatch = cleaned.match(/^(mongodb(?:\+srv)?:\/\/)(.+)$/i);
  if (!schemeMatch) {
    return [cleaned];
  }

  const [, scheme, remainder] = schemeMatch;
  const firstSlashIdx = remainder.indexOf('/');
  const authorityEnd = firstSlashIdx === -1 ? remainder.length : firstSlashIdx;
  const authority = remainder.slice(0, authorityEnd);
  const pathAndQuery = firstSlashIdx === -1 ? '/' : remainder.slice(firstSlashIdx);

  // Split credentials from host using the LAST '@' in authority (supports '@' in passwords)
  const lastAtIdx = authority.lastIndexOf('@');
  if (lastAtIdx === -1) {
    return [cleaned];
  }

  const rawCreds = authority.slice(0, lastAtIdx);
  const host = authority.slice(lastAtIdx + 1).trim();
  const colonIdx = rawCreds.indexOf(':');
  if (colonIdx === -1) {
    return [cleaned];
  }

  const rawUser = safeDecode(rawCreds.slice(0, colonIdx)).trim();
  const rawPassExact = safeDecode(rawCreds.slice(colonIdx + 1));
  const rawPassTrimmed = rawPassExact.trim();

  // Sanitize path/query so authSource=admin can be tried cleanly if needed
  const [rawPath, rawQuery] = pathAndQuery.split('?');
  const params = new URLSearchParams(rawQuery || '');
  if (!params.has('retryWrites')) params.set('retryWrites', 'true');
  if (!params.has('w')) params.set('w', 'majority');

  const safePath = rawPath && rawPath !== '/' ? `/${rawPath.replace(/^\/+/, '').replace(/\s+/g, '_')}` : '/';

  const candidates = new Set<string>();
  const makeUri = (pass: string, withAuthSourceAdmin: boolean): string => {
    const q = new URLSearchParams(params);
    if (withAuthSourceAdmin && !q.has('authSource')) {
      q.set('authSource', 'admin');
    }
    return `${scheme}${encodeURIComponent(rawUser)}:${encodeURIComponent(pass)}@${host}${safePath}?${q.toString()}`;
  };

  candidates.add(makeUri(rawPassTrimmed, false));
  if (rawPassExact !== rawPassTrimmed) {
    candidates.add(makeUri(rawPassExact, false));
  }
  candidates.add(makeUri(rawPassTrimmed, true));

  return Array.from(candidates);
}

export async function connectMongo(): Promise<Db | null> {
  if (connected && mongoDb) {
    return mongoDb;
  }

  const rawUri = appConfig.mongodb.uri;
  if (!rawUri) {
    lastStatusMessage = 'MONGODB_URI not configured';
    return null;
  }

  const candidates = buildCandidateUris(rawUri);
  let lastError = '';

  for (const candidateUri of candidates) {
    let attemptClient: MongoClient | null = null;
    try {
      attemptClient = new MongoClient(candidateUri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000,
      });
      await attemptClient.connect();
      const dbInstance = attemptClient.db(appConfig.mongodb.dbName);
      await dbInstance.command({ ping: 1 });

      client = attemptClient;
      mongoDb = dbInstance;
      connected = true;
      lastStatusMessage = 'connected';
      console.log(
        `[MongoDB] Connected to cluster "${appConfig.mongodb.clusterName}" (database: "${appConfig.mongodb.dbName}")`
      );
      return mongoDb;
    } catch (err) {
      lastError = sanitizeMongoError(err);
      if (attemptClient) {
        await attemptClient.close().catch(() => {});
      }
      // If it's a network/DNS error rather than auth, no need to retry alternate encodings
      if (!/auth/i.test(lastError)) {
        break;
      }
    }
  }

  connected = false;
  mongoDb = null;
  client = null;
  lastStatusMessage = lastError || 'Connection failed';
  console.warn(
    `[MongoDB] Unable to authenticate with MongoDB Atlas (${lastStatusMessage}). Verify MONGODB_URI credentials in Settings -> Secrets and Atlas Database Access. Running with local persistence fallback.`
  );
  return null;
}

export function getMongoDb(): Db | null {
  return connected ? mongoDb : null;
}

export function isMongoConnected(): boolean {
  return connected && mongoDb !== null;
}

export function getMongoLastStatus(): string {
  return lastStatusMessage;
}

export async function disconnectMongo(): Promise<void> {
  if (client) {
    try {
      await client.close();
      console.log('[MongoDB] Connection closed gracefully');
    } catch (err) {
      console.warn(`[MongoDB] Error closing connection: ${sanitizeMongoError(err)}`);
    } finally {
      client = null;
      mongoDb = null;
      connected = false;
    }
  }
}
