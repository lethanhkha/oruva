import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { closePool, getDb } from './client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsFolder = path.resolve(__dirname, '../../drizzle');

async function runMigrations() {
  const db = getDb();
  console.log(`[oruva] Running migrations from ${migrationsFolder}...`);
  await migrate(db, { migrationsFolder });
  console.log('[oruva] Migrations completed successfully.');
}

runMigrations()
  .catch((error) => {
    console.error('[oruva] Migration failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
