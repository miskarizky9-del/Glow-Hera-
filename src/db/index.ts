import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const databaseUrl = process.env['DATABASE_URL'];
    const sharedPoolOptions = {
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    };

    global._postgresPool = databaseUrl
      ? new Pool({
          ...sharedPoolOptions,
          connectionString: databaseUrl,
          ssl: databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')
            ? false
            : { rejectUnauthorized: false },
        })
      : new Pool({
          ...sharedPoolOptions,
          host: process.env['SQL_HOST'],
          user: process.env['SQL_USER'],
          password: process.env['SQL_PASSWORD'],
          database: process.env['SQL_DB_NAME'],
        });

    global._postgresPool.on('error', (err) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('Connection terminated unexpectedly') || msg.includes('ECONNRESET')) {
        console.warn('Idle SQL connection closed by database; pool will reconnect on next query.');
        return;
      }
      console.error('SQL pool error:', msg);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
