import type { JSX } from 'react';
import { CodeBlock } from './Markdown.js';
import { symbolAnchor } from './search.js';
import type { ApiSymbol, DocsContent } from './types.js';

const KIND_ORDER = ['function', 'const', 'class', 'interface', 'type'] as const;
const KIND_TITLE: Readonly<Record<ApiSymbol['kind'], string>> = {
  function: 'Functions',
  const: 'Constants',
  class: 'Classes',
  interface: 'Interfaces',
  type: 'Types',
};

export function apiGroups(
  content: DocsContent,
  module: string,
): readonly {
  readonly kind: ApiSymbol['kind'];
  readonly title: string;
  readonly symbols: readonly ApiSymbol[];
}[] {
  const symbols = content.api[module] ?? [];
  return KIND_ORDER.map((kind) => ({
    kind,
    title: KIND_TITLE[kind],
    symbols: symbols.filter((symbol) => symbol.kind === kind),
  })).filter((group) => group.symbols.length > 0);
}

function Symbol(props: {
  readonly module: string;
  readonly symbol: ApiSymbol;
  readonly content: DocsContent;
}): JSX.Element {
  const { symbol, content, module } = props;
  const note = content.notes[module]?.[symbol.name];
  const callable = symbol.signatures.length > 0;
  const example = note?.example === undefined ? undefined : content.snippets[note.example];
  const declarationLines = symbol.declaration.split('\n').length;
  return (
    <section
      className="dx-symbol"
      id={symbolAnchor(symbol.name)}
      aria-labelledby={`${symbolAnchor(symbol.name)}-h`}
    >
      <h3 id={`${symbolAnchor(symbol.name)}-h`}>
        <code>{symbol.name}</code>
        <span className={`dx-kind dx-kind-${symbol.kind}`}>{symbol.kind}</span>
        <a
          className="dx-anchor"
          href={`#${symbolAnchor(symbol.name)}`}
          aria-label={`Link to ${symbol.name}`}
        >
          #
        </a>
      </h3>
      {note?.purpose === undefined ? null : <p>{note.purpose}</p>}
      {callable ? (
        symbol.signatures.map((signature, index) => (
          <div key={String(index)}>
            <CodeBlock code={signature.text} language="ts" title="Signature" />
            {signature.parameters.length === 0 ? null : (
              <div
                className="dx-table"
                role="region"
                tabIndex={0}
                aria-label={`${symbol.name} parameters`}
              >
                <table>
                  <thead>
                    <tr>
                      <th>Parameter</th>
                      <th>Type</th>
                      <th>Required</th>
                    </tr>
                  </thead>
                  <tbody>
                    {signature.parameters.map((parameter) => (
                      <tr key={parameter.name}>
                        <td>
                          <code>{parameter.name}</code>
                        </td>
                        <td>
                          <code>{parameter.type}</code>
                        </td>
                        <td>{parameter.optional ? 'No' : 'Yes'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="dx-returns">
              <strong>Returns</strong> <code>{signature.returns}</code>
            </p>
          </div>
        ))
      ) : declarationLines > 14 ? (
        <details>
          <summary>Show declaration ({String(declarationLines)} lines)</summary>
          <CodeBlock code={symbol.declaration} language="ts" title="Declaration" />
        </details>
      ) : (
        <CodeBlock code={symbol.declaration} language="ts" title="Declaration" />
      )}
      {callable ? (
        <p className="dx-errors">
          <strong>Errors</strong> {note?.errors ?? content.defaults[module] ?? 'Not applicable.'}
        </p>
      ) : null}
      {example === undefined ? null : (
        <details>
          <summary>Example</summary>
          <CodeBlock code={example} language="ts" title={`${note?.example ?? 'example'}.ts`} />
        </details>
      )}
    </section>
  );
}

export function ApiView(props: {
  readonly module: string;
  readonly content: DocsContent;
}): JSX.Element {
  const groups = apiGroups(props.content, props.module);
  return (
    <div className="dx-api">
      {groups.map((group) => (
        <section key={group.kind} aria-labelledby={`api-${group.kind}`}>
          <h2 id={`api-${group.kind}`}>
            {group.title} <span className="dx-count">{group.symbols.length}</span>
          </h2>
          {group.symbols.map((symbol) => (
            <Symbol
              key={symbol.name}
              module={props.module}
              symbol={symbol}
              content={props.content}
            />
          ))}
        </section>
      ))}
    </div>
  );
}
