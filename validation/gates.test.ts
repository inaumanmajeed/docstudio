import { describe, expect, it } from 'vitest';
import { runG1 } from './g1-pagination/spike.js';
import { runG2 } from './g2-rtl-fonts/spike.js';
import { runG3 } from './g3-header-footer/spike.js';
import { runG4 } from './g4-parity/spike.js';
import { runG5 } from './g5-fixed-layout/spike.js';
import { withBrowser } from './lib/pdf.js';
import type { GateResult } from './lib/result.js';

function failures(result: GateResult): string[] {
  return result.checks.filter((c) => !c.ok).map((c) => `${c.name}: ${c.detail}`);
}

describe('Phase 0 rendering gates', () => {
  const cases: readonly [string, (browser: Parameters<typeof runG1>[0]) => Promise<GateResult>][] =
    [
      ['G1 pagination and flow layout', runG1],
      ['G2 right-to-left text and fonts', runG2],
      ['G3 header and footer strategies', runG3],
      ['G4 preview and PDF parity', runG4],
      ['G5 fixed layout precision', runG5],
    ];
  for (const [name, run] of cases) {
    it(
      name,
      async () => {
        const result = await withBrowser(run);
        expect(failures(result)).toEqual([]);
      },
      180_000,
    );
  }
});
