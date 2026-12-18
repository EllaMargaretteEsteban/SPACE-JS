import 'dotenv/config';
import bcrypt from 'bcrypt';
import mysql from 'mysql2/promise';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const schoolDomain = (process.env.SCHOOL_EMAIL_DOMAIN || 'example.test').replace(/^@/, '');
const connection = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  database: process.env.DB_DATABASE || 'space',
  user: process.env.DB_USERNAME || 'root',
  password: process.env.DB_PASSWORD || '',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  timezone: '+08:00',
  multipleStatements: true,
});

try {
  const files = (await readdir(path.join(here, 'seeds'))).filter((file) => file.endsWith('.sql')).sort();
  for (const file of files) {
    const sql = (await readFile(path.join(here, 'seeds', file), 'utf8')).replaceAll('{{SCHOOL_EMAIL_DOMAIN}}', schoolDomain);
    await connection.query(sql);
    console.info(`Loaded ${file}`);
  }
  const passwordHash = await bcrypt.hash('SpaceDemo#2026', 12);
  await connection.execute('UPDATE users SET password_hash = ? WHERE email LIKE ?', [passwordHash, `%@${schoolDomain}`]);
  console.info(`Seeded placeholder accounts. Demo password: SpaceDemo#2026`);
} finally {
  await connection.end();
}
