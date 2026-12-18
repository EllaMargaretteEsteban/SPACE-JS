import 'dotenv/config';
import mysql from 'mysql2/promise';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const databaseName = process.env.DB_DATABASE || 'space';
if (!/^[a-zA-Z0-9_]+$/.test(databaseName)) throw new Error('DB_DATABASE may contain only letters, numbers, and underscores.');

const connection = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  database: databaseName,
  user: process.env.DB_USERNAME || 'root',
  password: process.env.DB_PASSWORD || '',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  timezone: '+08:00',
  multipleStatements: true,
});

try {
  await connection.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    migration VARCHAR(190) NOT NULL UNIQUE,
    applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  const files = (await readdir(path.join(here, 'migrations'))).filter((file) => file.endsWith('.sql')).sort();
  for (const file of files) {
    const [[existing]] = await connection.query('SELECT id FROM schema_migrations WHERE migration = ?', [file]);
    if (existing) continue;
    const sql = await readFile(path.join(here, 'migrations', file), 'utf8');
    await connection.query(sql);
    await connection.execute('INSERT INTO schema_migrations (migration) VALUES (?)', [file]);
    console.info(`Applied ${file}`);
  }
  console.info(`Database ${databaseName} is ready.`);
} finally {
  await connection.end();
}
