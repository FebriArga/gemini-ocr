export type DB = D1Database;

export function getDb(platform: App.Platform | undefined): DB {
  if (!platform?.env?.DB) {
    throw new Error('D1 binding "DB" is not available on platform.env');
  }
  return platform.env.DB;
}

export function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

export async function first<T>(stmt: D1PreparedStatement): Promise<T | null> {
  const row = await stmt.first<T>();
  return row ?? null;
}

export async function all<T>(stmt: D1PreparedStatement): Promise<T[]> {
  const res = await stmt.all<T>();
  return res.results ?? [];
}

export async function run(stmt: D1PreparedStatement): Promise<D1Result> {
  return stmt.run();
}

export async function batch(db: DB, stmts: D1PreparedStatement[]): Promise<D1Result[]> {
  return db.batch(stmts);
}
