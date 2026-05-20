import type { DB } from '../db';
import { first } from '../db';

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  created_at: number;
}

export async function getUserByEmail(db: DB, email: string): Promise<UserRow | null> {
  return first<UserRow>(
    db.prepare(`SELECT * FROM users WHERE email = ? LIMIT 1`).bind(email.toLowerCase())
  );
}

export async function getUserById(db: DB, id: string): Promise<UserRow | null> {
  return first<UserRow>(db.prepare(`SELECT * FROM users WHERE id = ? LIMIT 1`).bind(id));
}
