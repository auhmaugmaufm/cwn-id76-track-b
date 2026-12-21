import { closeDb, migrate } from '../lib/db';
migrate().finally(closeDb).catch(error => { console.error(error); process.exitCode = 1; });
