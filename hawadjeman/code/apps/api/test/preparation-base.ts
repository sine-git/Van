/** Recrée la base de test à zéro avant la suite : migrations + données de départ. */
import { execSync } from 'child_process';
import { join } from 'path';

export default async function () {
  require('./environnement');
  const cwd = join(__dirname, '..');
  execSync(`docker exec hawadjeman-postgres psql -U hawadjeman -d postgres -c "DROP DATABASE IF EXISTS hawadjeman_test WITH (FORCE)" -c "CREATE DATABASE hawadjeman_test"`, { stdio: 'ignore' });
  execSync('npx prisma migrate deploy', { cwd, stdio: 'ignore', env: process.env });
  execSync('npx ts-node prisma/seed.ts', { cwd, stdio: 'ignore', env: process.env });
}
