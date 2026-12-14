import { neon, Pool } from '@neondatabase/serverless'
import { drizzle as drizzleHttp } from 'drizzle-orm/neon-http'
import { drizzle as drizzleWs } from 'drizzle-orm/neon-serverless'
import * as schema from './schema'

/** Pool-based client. Used by the seed script and by withTransaction. */
export function createDb(connectionString: string) {
  return drizzleWs({ client: new Pool({ connectionString }), schema, casing: 'snake_case' })
}

export type Database = ReturnType<typeof createDb>

/** HTTP client for normal queries. Holds no socket, so it's safe on Workers. */
export function useDb() {
  return drizzleHttp({
    client: neon(useRuntimeConfig().databaseUrl),
    schema,
    casing: 'snake_case'
  })
}

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0]

/** Runs a transaction on a Pool that lives only for this call. */
export async function withTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const pool = new Pool({ connectionString: useRuntimeConfig().databaseUrl })
  const db = drizzleWs({ client: pool, schema, casing: 'snake_case' })
  try {
    return await db.transaction(fn)
  } finally {
    await pool.end()
  }
}

export function isUniqueViolation(error: unknown): boolean {
  for (let current = error; current instanceof Error; current = current.cause) {
    if ('code' in current && current.code === '23505') return true
  }
  return false
}