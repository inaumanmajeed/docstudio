import { withBrowser } from '../lib/pdf.js';
import { runG5 } from './spike.js';

const result = await withBrowser(runG5);
console.log(JSON.stringify(result.metrics, null, 2));
process.exit(result.checks.every((c) => c.ok) ? 0 : 1);
