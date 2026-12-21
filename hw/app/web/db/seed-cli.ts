import { closeDb } from '../lib/db';
import { seed } from './seed';
seed().finally(closeDb).catch(error => { console.error(error); process.exitCode = 1; });
