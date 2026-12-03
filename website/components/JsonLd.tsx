import { serializeLd } from '@/lib/seo';

export function JsonLd({ data }: { readonly data: Record<string, unknown> }): React.JSX.Element {
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeLd(data) }} />
  );
}
