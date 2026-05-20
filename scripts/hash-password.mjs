#!/usr/bin/env node
// Usage: node scripts/hash-password.mjs <plain-text-password>
import bcrypt from 'bcryptjs';

const plain = process.argv[2];
if (!plain) {
  console.error('Usage: node scripts/hash-password.mjs <password>');
  process.exit(1);
}

const hash = await bcrypt.hash(plain, 10);
console.log(hash);
