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
      max: 10,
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
