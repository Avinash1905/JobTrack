import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLogger, loadEnvConfig } from '@jobtrack/shared';
import { createDatabaseConnection, loadMigrationsFromDir, MigrationRunner } from './db/index.js';
import { createApiApp } from './http/app.js';
import { mountAllJobTrackModules } from './modules/mount-all.js';

export function startServer() {
  const config = loadEnvConfig();
  const logger = createLogger('jobtrack-api', config.LOG_LEVEL);
  const db = createDatabaseConnection(config.DATABASE_URL);

  const currentDir = dirname(fileURLToPath(import.meta.url));
  const migrationsDir = resolve(currentDir, '../migrations');
  const runner = new MigrationRunner(db);
  const migrationReport = runner.migrateUp(loadMigrationsFromDir(migrationsDir));

  logger.info('database_migrations_complete', {
    applied: migrationReport.applied.length,
    totalApplied: migrationReport.totalApplied,
  });

  const { app } = createApiApp({
    config,
    db,
    logger,
    mountModules: (apiRouter, registry) => mountAllJobTrackModules(apiRouter, registry, db, config),
  });
  const server = app.listen(config.API_PORT, config.API_HOST, () => {
    logger.info('api_server_listening', {
      host: config.API_HOST,
      port: config.API_PORT,
      env: config.NODE_ENV,
    });
  });

  const shutdown = (signal: string) => {
    logger.info('api_server_shutting_down', { signal });
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return { app, server, db, config };
}

const isEntrypoint = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isEntrypoint) {
  startServer();
}
