import 'dotenv/config';
import { syncContentFromDisk } from './syncContent.js';
import { getDbPath } from './db.js';

const summary = syncContentFromDisk();
console.log(`Synced content into SQLite (${getDbPath()}):`, summary);
