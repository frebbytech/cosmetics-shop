import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();
import { getPgPool } from './index';
import { runMigrations } from './migrations';

async function main() {
  const pool = getPgPool();
  if (!pool) {
    console.error('DATABASE_URL is not set. Nothing to migrate.');
    process.exit(1);
  }
  const applied = await runMigrations(pool, (msg) => console.log(msg));
  console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.');
  await pool.end();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
