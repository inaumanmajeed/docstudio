import { renderMarkdown } from '@/lib/markdown';

export async function Code({
  code,
  lang = 'ts',
  title,
}: {
  readonly code: string;
  readonly lang?: string;
  readonly title?: string;
}): Promise<React.JSX.Element> {
  const meta = title === undefined ? '' : ` title="${title}"`;
  const rendered = await renderMarkdown(`\`\`\`${lang}${meta}\n${code}\n\`\`\``);
  return <div dangerouslySetInnerHTML={{ __html: rendered.html }} />;
}
