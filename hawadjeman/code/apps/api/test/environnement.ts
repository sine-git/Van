/** Charge .env puis bascule sur la base de test (jamais la base de développement). */
import { readFileSync } from 'fs';
import { join } from 'path';

for (const ligne of readFileSync(join(__dirname, '..', '.env'), 'utf8').split('\n')) {
  const m = ligne.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
}
process.env.DATABASE_URL = 'postgresql://hawadjeman:hawadjeman@localhost:5432/hawadjeman_test?schema=public';
process.env.TACHES_DESACTIVEES = 'true';
process.env.PAYMENT_PROVIDER = 'simulator';
process.env.STORAGE_DRIVER = 'local';
process.env.STORAGE_PUBLIC_URL = 'http://localhost:4100/media';
process.env.STORAGE_LOCAL_DIR = join(__dirname, '..', 'uploads-test');
