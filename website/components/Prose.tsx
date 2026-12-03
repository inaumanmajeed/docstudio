export function Prose({ html }: { readonly html: string }): React.JSX.Element {
  return <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />;
}
