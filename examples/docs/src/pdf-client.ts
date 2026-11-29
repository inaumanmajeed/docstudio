import { compile } from '../../../src/core/index.js';
import { createPdfClient, type FetchLike } from '../../../src/pdf/index.js';

export async function run(fetch: FetchLike): Promise<{ ok: boolean; pages: number | undefined }> {
  const compiled = compile({
    template: { schemaVersion: '1.0.0', body: [{ id: 'hello', type: 'text', content: ['Hello'] }] },
    data: {},
  });
  if (compiled.tree === undefined) throw new Error('did not compile');
  const client = createPdfClient({
    endpoint: 'https://docs.example.com/api/pdf',
    fetch,
    headers: { authorization: 'Bearer token' },
    timeoutMs: 30000,
  });
  const result = await client.render({ rdt: compiled.tree, options: { title: 'Hello' } });
  return result.ok ? { ok: true, pages: result.pages } : { ok: false, pages: undefined };
}
