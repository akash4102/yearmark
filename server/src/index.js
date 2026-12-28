import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { createDb } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const port = Number(process.env.PORT) || 4000;
const dbPath = process.env.YEARMARK_DB || path.join(__dirname, '..', 'data', 'yearmark.db');
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');

const db = createDb(dbPath);
const app = createApp({ db, clientDist });

const server = app.listen(port, () => {
  console.log(`Yearmark API listening on http://localhost:${port}`);
  console.log(`Database: ${dbPath}`);
});

function shutdown() {
  server.close(() => {
    try {
      db.close();
    } catch {
      // already closed
    }
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
