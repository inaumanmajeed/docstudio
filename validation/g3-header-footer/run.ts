import { withBrowser } from '../lib/pdf.js';
import { runG3 } from './spike.js';

const result = await withBrowser(runG3);
console.log(JSON.stringify(result.metrics, null, 2));
process.exit(result.checks.every((c) => c.ok) ? 0 : 1);
