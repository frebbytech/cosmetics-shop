import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

declare global {
  var _beautenPgPool: Pool | undefined;
}

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && url.length > 0 && !url.includes('MY_'));
}

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super('The store database is not configured.');
    this.name = 'DatabaseNotConfiguredError';
  }
}

/**
 * True when the app is serving real traffic (a production server or a Netlify
 * deploy). `next build` is excluded because env vars may only exist at runtime.
 */
export function isProductionRuntime(): boolean {
  if (process.env.NEXT_PHASE === 'phase-production-build') return false;
  return (
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL)
  );
}

export class DatabaseUnavailableError extends Error {
  constructor() {
    super('The store database is temporarily unavailable.');
    this.name = 'DatabaseUnavailableError';
  }
}

/**
 * Call before touching the in-memory sample store. In production it always refuses:
 * - DATABASE_URL missing: logs loudly and throws DatabaseNotConfiguredError.
 * - DATABASE_URL set (so a query just failed): throws DatabaseUnavailableError so
 *   the request fails visibly instead of showing sample products or sample orders.
 * Neither error message holds secrets.
 */
export function assertMemoryFallbackAllowed(): void {
  if (!isProductionRuntime()) return;
  if (isDatabaseConfigured()) {
    throw new DatabaseUnavailableError();
  }
  console.error(
    '[FATAL] DATABASE_URL is missing or invalid in production. Refusing to fall back to ' +
      'in-memory sample data (orders and stock would be lost). Set DATABASE_URL in the ' +
      'hosting environment variables and redeploy.'
  );
  throw new DatabaseNotConfiguredError();
}

function isServerless(): boolean {
  return Boolean(
    process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL
  );
}

/**
 * Each serverless instance handles one request at a time, so it only needs one or
 * two connections. Many instances x 10 connections would exhaust Supabase's
 * pooler. Override with DB_POOL_MAX if needed.
 */
function getPoolMax(): number {
  const configured = Number(process.env.DB_POOL_MAX);
  if (Number.isInteger(configured) && configured > 0) return configured;
  return isServerless() ? 2 : 10;
}

export function getPgPool(): Pool | null {
  if (!isDatabaseConfigured()) {
    return null;
  }

  if (!global._beautenPgPool) {
    const connectionString = process.env.DATABASE_URL!.trim();
    const isLocal =
      connectionString.includes('localhost') || connectionString.includes('127.0.0.1');

    global._beautenPgPool = new Pool({
      connectionString,
      max: getPoolMax(),
      // Release idle connections quickly so frozen serverless instances don't
      // hold pooler slots open.
      idleTimeoutMillis: isServerless() ? 5000 : 30000,
      connectionTimeoutMillis: 12000,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });

    global._beautenPgPool.on('error', (err) => {
      console.error('Unexpected Supabase PostgreSQL pool error:', err);
    });
  }

  return global._beautenPgPool;
}

export function getDb(): NodePgDatabase<typeof schema> | null {
  const pool = getPgPool();
  if (!pool) return null;
  return drizzle(pool, { schema });
}
