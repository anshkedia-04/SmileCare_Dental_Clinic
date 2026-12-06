import fs from 'node:fs';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

async function start() {
  const databaseDir = path.resolve(__dirname, '../.pgdata');
  const pg = new EmbeddedPostgres({
    databaseDir,
    user: 'dental_admin',
    password: 'dental_secret',
    port: 5432,
    persistent: true,
  });

  if (!fs.existsSync(path.join(databaseDir, 'PG_VERSION'))) {
    console.log('Initializing local PostgreSQL data directory...');
    await pg.initialise();
  }

  await pg.start();
  try {
    await pg.createDatabase('dental_saas');
    console.log('Created database dental_saas');
  } catch {
    // Database already exists
  }

  console.log('Local PostgreSQL running on postgresql://dental_admin:dental_secret@localhost:5432/dental_saas');

  const shutdown = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
