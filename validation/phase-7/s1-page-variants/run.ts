import { withBrowser } from '../../lib/pdf.js';
import { runS1 } from './spike.js';

const result = await withBrowser(runS1);
console.log(JSON.stringify(result.metrics, null, 2));
process.exit(0);
