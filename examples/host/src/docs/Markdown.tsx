import { useState, type JSX, type ReactNode } from 'react';
import { highlight } from './highlight.js';
import type { Block, Inline } from './markdown-parser.js';
import type { DocsContent } from './types.js';

export interface LinkTarget {
  readonly kind: 'internal' | 'external' | 'anchor' | 'unresolved';
  readonly href: string;
}

export function resolveHref(href: string, content: DocsContent): LinkTarget {
  if (/^https?:\/\//.test(href)) return { kind: 'external', href };
  if (href.startsWith('#')) return { kind: 'anchor', href };
  const hashAt = href.indexOf('#');
  const target = hashAt < 0 ? href : href.slice(0, hashAt);
  const hash = hashAt < 0 ? '' : href.slice(hashAt);
  const id = target.startsWith('article:')
    ? target.slice('article:'.length)
    : (content.fileToArticle[target.split('/').pop() ?? ''] ?? '');
  const article = content.articles[id];
  if (article === undefined) return { kind: 'unresolved', href };
  return { kind: 'internal', href: `/docs/${article.section}/${article.id}${hash}` };
}

export interface RenderContext {
  readonly content: DocsContent;
  readonly navigate: (href: string) => void;
  readonly directive: (name: string) => ReactNode;
}

function assetUrl(src: string): string {
  return src.startsWith('asset:') ? `/docs/assets/${src.slice('asset:'.length)}` : src;
}

function InlineNodes(props: {
  readonly parts: readonly Inline[];
  readonly ctx: RenderContext;
}): JSX.Element {
  return (
    <>
      {props.parts.map((part, index) => {
        const key = `${part.t}${String(index)}`;
        switch (part.t) {
          case 'text':
            return <span key={key}>{part.v}</span>;
          case 'code': {
            const link = /^[\w-]+\.md$/.test(part.v)
              ? resolveHref(part.v, props.ctx.content)
              : undefined;
            if (link !== undefined && link.kind === 'internal') {
              return (
                <a
                  key={key}
                  className="dx-code-link"
                  href={link.href}
                  onClick={(event) => {
                    event.preventDefault();
                    props.ctx.navigate(link.href);
                  }}
                >
                  <code>{part.v}</code>
                </a>
              );
            }
            return <code key={key}>{part.v}</code>;
          }
          case 'strong':
            return (
              <strong key={key}>
                <InlineNodes parts={part.c} ctx={props.ctx} />
              </strong>
            );
          case 'em':
            return (
              <em key={key}>
                <InlineNodes parts={part.c} ctx={props.ctx} />
              </em>
            );
          case 'img':
            return <img key={key} src={assetUrl(part.src)} alt={part.alt} loading="lazy" />;
          case 'link': {
            const target = resolveHref(part.href, props.ctx.content);
            if (target.kind === 'external') {
              return (
                <a key={key} href={target.href} target="_blank" rel="noopener noreferrer">
                  <InlineNodes parts={part.c} ctx={props.ctx} />
                </a>
              );
            }
            if (target.kind === 'unresolved') {
              return (
                <span key={key} className="dx-broken">
                  <InlineNodes parts={part.c} ctx={props.ctx} />
                </span>
              );
            }
            return (
              <a
                key={key}
                href={target.href}
                onClick={(event) => {
                  if (target.kind === 'anchor') return;
                  event.preventDefault();
                  props.ctx.navigate(target.href);
                }}
              >
                <InlineNodes parts={part.c} ctx={props.ctx} />
              </a>
            );
          }
        }
      })}
    </>
  );
}

export function CodeBlock(props: {
  readonly code: string;
  readonly language: string;
  readonly title?: string | undefined;
}): JSX.Element {
  const [copied, setCopied] = useState(false);
  const tokens = highlight(props.code, props.language);
  return (
    <figure className="dx-code">
      <figcaption>
        <span>{props.title ?? props.language}</span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(props.code).then(() => {
              setCopied(true);
              setTimeout(() => {
                setCopied(false);
              }, 1500);
            });
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </figcaption>
      <pre tabIndex={0}>
        <code>
          {tokens.map((token, index) => (
            <span key={String(index)} className={`dx-t-${token.kind}`}>
              {token.text}
            </span>
          ))}
        </code>
      </pre>
    </figure>
  );
}

const CALLOUT_LABEL = {
  note: 'Note',
  tip: 'Tip',
  warning: 'Warning',
  danger: 'Important',
} as const;

export function Blocks(props: {
  readonly blocks: readonly Block[];
  readonly ctx: RenderContext;
}): JSX.Element {
  const { ctx } = props;
  return (
    <>
      {props.blocks.map((block, index) => {
        const key = `${block.t}${String(index)}`;
        switch (block.t) {
          case 'h': {
            const Tag = block.level === 2 ? 'h2' : block.level === 3 ? 'h3' : 'h4';
            return (
              <Tag key={key} id={block.id}>
                <InlineNodes parts={block.c} ctx={ctx} />
                <a className="dx-anchor" href={`#${block.id}`} aria-label={`Link to ${block.text}`}>
                  #
                </a>
              </Tag>
            );
          }
          case 'p':
            return (
              <p key={key}>
                <InlineNodes parts={block.c} ctx={ctx} />
              </p>
            );
          case 'code':
            return <CodeBlock key={key} code={block.v} language={block.lang} title={block.title} />;
          case 'list': {
            const List = block.ordered ? 'ol' : 'ul';
            return (
              <List key={key}>
                {block.items.map((item, itemIndex) => (
                  <li key={String(itemIndex)}>
                    <InlineNodes parts={item.c} ctx={ctx} />
                    {item.sub === undefined ? null : <Blocks blocks={[item.sub]} ctx={ctx} />}
                  </li>
                ))}
              </List>
            );
          }
          case 'table':
            return (
              <div key={key} className="dx-table" role="region" tabIndex={0} aria-label="Table">
                <table>
                  <thead>
                    <tr>
                      {block.head.map((cell, cellIndex) => (
                        <th key={String(cellIndex)} style={{ textAlign: block.align[cellIndex] }}>
                          <InlineNodes parts={cell} ctx={ctx} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rowIndex) => (
                      <tr key={String(rowIndex)}>
                        {row.map((cell, cellIndex) => (
                          <td key={String(cellIndex)} style={{ textAlign: block.align[cellIndex] }}>
                            <InlineNodes parts={cell} ctx={ctx} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'quote':
            return (
              <blockquote key={key}>
                <Blocks blocks={block.c} ctx={ctx} />
              </blockquote>
            );
          case 'callout':
            return (
              <aside key={key} className={`dx-callout dx-${block.kind}`} role="note">
                <strong>{CALLOUT_LABEL[block.kind]}</strong>
                <Blocks blocks={block.c} ctx={ctx} />
              </aside>
            );
          case 'steps':
            return (
              <ol key={key} className="dx-steps">
                {block.items.map((item, itemIndex) => (
                  <li key={String(itemIndex)}>
                    <Blocks blocks={item} ctx={ctx} />
                  </li>
                ))}
              </ol>
            );
          case 'directive':
            return <div key={key}>{ctx.directive(block.name)}</div>;
          case 'hr':
            return <hr key={key} />;
        }
      })}
    </>
  );
}
