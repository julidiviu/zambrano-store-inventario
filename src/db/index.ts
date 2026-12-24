import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('Falta la variable de entorno DATABASE_URL');
}

const globalParaDb = globalThis as unknown as { clientePostgres?: ReturnType<typeof postgres> };

export const clientePostgres =
  globalParaDb.clientePostgres ?? postgres(connectionString, { connect_timeout: 5 });

if (process.env.NODE_ENV !== 'production') {
  globalParaDb.clientePostgres = clientePostgres;
}

export const db = drizzle(clientePostgres, { schema });
