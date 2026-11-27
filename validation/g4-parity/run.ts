import { withBrowser } from '../lib/pdf.js';
import { runG4 } from './spike.js';

const result = await withBrowser(runG4);
console.log(JSON.stringify(result.metrics, null, 2));
process.exit(result.checks.every((c) => c.ok) ? 0 : 1);
