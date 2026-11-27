import { withBrowser } from '../lib/pdf.js';
import { runG1 } from './spike.js';

const result = await withBrowser(runG1);
console.log(JSON.stringify(result.metrics, null, 2));
process.exit(result.checks.every((c) => c.ok) ? 0 : 1);
