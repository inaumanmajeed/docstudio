import { withBrowser } from '../../lib/pdf.js';
import { finish, newResult, saveArtifact } from '../../lib/result.js';
import { runDigits } from './digits.js';
import { runPrintPath } from './print-path.js';
import { runTextLayer } from './text-layer.js';

const GATE = 'phase-7-s2';
const result = newResult(GATE);
const run = await withBrowser(async (browser) => ({
  textLayer: await runTextLayer(browser, result),
  printPath: await runPrintPath(browser, result),
}));
const digits = runDigits(result);
saveArtifact(GATE, 'details.json', `${JSON.stringify({ ...run, digits }, null, 2)}\n`);
finish(result);
