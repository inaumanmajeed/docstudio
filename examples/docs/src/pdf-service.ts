import { compile } from '../../../src/core/index.js';
import { createPdfService, launchPlaywright } from '../../../src/server/index.js';

export async function run(): Promise<{ bytes: number; pages: number }> {
  const compiled = compile({
    template: {
      schemaVersion: '1.0.0',
      body: [{ id: 'hello', type: 'text', content: ['Hello PDF'] }],
    },
    data: {},
  });
  if (compiled.tree === undefined) throw new Error('did not compile');
  const service = createPdfService({
    launchBrowser: () => launchPlaywright(),
    limits: { concurrency: 1, jobTimeoutMs: 30000 },
  });
  try {
    const result = await service.render({ rdt: compiled.tree, options: { title: 'Hello' } });
    if (!result.ok) throw new Error(result.diagnostics.map((item) => item.message).join('; '));
    return { bytes: result.pdf.length, pages: result.pages };
  } finally {
    await service.close();
  }
}
