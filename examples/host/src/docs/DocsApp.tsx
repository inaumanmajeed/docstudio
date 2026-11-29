import { useCallback, useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import { ApiView, apiGroups } from './ApiView.js';
import { Blocks, type RenderContext } from './Markdown.js';
import { parseMarkdown, type Block } from './markdown-parser.js';
import { groupOf, hrefOf, neighbours, resolveRoute, sectionArticles } from './routing.js';
import { buildIndex, search, type SearchHit } from './search.js';
import type { Article, DocsContent, SectionMeta } from './types.js';
import { UiMap } from './UiMap.js';

interface Location {
  readonly pathname: string;
  readonly hash: string;
}

function currentLocation(): Location {
  return { pathname: window.location.pathname, hash: window.location.hash };
}

function useLocation(): { readonly location: Location; readonly go: (href: string) => void } {
  const [location, setLocation] = useState<Location>(currentLocation);
  useEffect(() => {
    const onPop = (): void => {
      setLocation(currentLocation());
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
    };
  }, []);
  const go = useCallback((href: string): void => {
    const url = new URL(href, window.location.origin);
    window.history.pushState(null, '', `${url.pathname}${url.hash}`);
    setLocation({ pathname: url.pathname, hash: url.hash });
  }, []);
  return { location, go };
}

function Highlighted(props: { readonly text: string; readonly query: string }): JSX.Element {
  const words = props.query
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 1);
  if (words.length === 0) return <>{props.text}</>;
  const pattern = new RegExp(
    `(${words.map((word) => word.replace(/[.*+?^${'$'}{}()|[\]\\]/g, '\\$&')).join('|')})`,
    'ig',
  );
  return (
    <>
      {props.text
        .split(pattern)
        .map((part, index) =>
          index % 2 === 1 ? (
            <mark key={String(index)}>{part}</mark>
          ) : (
            <span key={String(index)}>{part}</span>
          ),
        )}
    </>
  );
}

function SearchBox(props: {
  readonly content: DocsContent;
  readonly onOpen: (hit: SearchHit) => void;
}): JSX.Element {
  const index = useMemo(() => buildIndex(props.content), [props.content]);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const hits = useMemo(() => search(index, query), [index, query]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const target = event.target;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;
      if (
        (event.key === '/' && !typing) ||
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')
      ) {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, []);
  const choose = (hit: SearchHit | undefined): void => {
    if (hit === undefined) return;
    props.onOpen(hit);
    setOpen(false);
    setQuery('');
  };
  const showPanel = open && query.trim() !== '';
  return (
    <div className="dx-search" role="search">
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-label="Search documentation"
        aria-expanded={showPanel}
        aria-controls="dx-results"
        aria-activedescendant={
          showPanel && hits.length > 0 ? `dx-hit-${String(active)}` : undefined
        }
        placeholder="Search documentation  ( / )"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => {
          setOpen(true);
        }}
        onBlur={() => {
          setTimeout(() => {
            setOpen(false);
          }, 150);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive((value) => Math.min(value + 1, Math.max(hits.length - 1, 0)));
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((value) => Math.max(value - 1, 0));
          } else if (event.key === 'Enter') {
            event.preventDefault();
            choose(hits[active]);
          } else if (event.key === 'Escape') {
            setQuery('');
            setOpen(false);
          }
        }}
      />
      {query === '' ? null : (
        <button
          type="button"
          className="dx-clear"
          aria-label="Clear search"
          onClick={() => {
            setQuery('');
            input.current?.focus();
          }}
        >
          x
        </button>
      )}
      {showPanel ? (
        <div className="dx-results" id="dx-results" role="listbox" aria-label="Search results">
          {hits.length === 0 ? (
            <p className="dx-empty" role="status">
              No results for <strong>{query}</strong>. Try a component name, an API name or a topic.
            </p>
          ) : (
            hits.map((hit, position) => {
              const article = props.content.articles[hit.articleId];
              return (
                <div
                  key={`${hit.articleId}#${hit.anchor ?? ''}`}
                  id={`dx-hit-${String(position)}`}
                  role="option"
                  aria-selected={position === active}
                  className={position === active ? 'dx-hit dx-active' : 'dx-hit'}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    choose(hit);
                  }}
                  onMouseEnter={() => {
                    setActive(position);
                  }}
                >
                  <span className="dx-hit-path">
                    {article === undefined ? '' : groupOf(props.content, article)} /{' '}
                    {article?.title ?? ''}
                  </span>
                  <strong>
                    <Highlighted text={hit.heading} query={query} />
                  </strong>
                  <span className="dx-hit-snippet">
                    <Highlighted text={hit.snippet} query={query} />
                  </span>
                </div>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}

function Sidebar(props: {
  readonly content: DocsContent;
  readonly section: SectionMeta;
  readonly active: Article | undefined;
  readonly navigate: (href: string) => void;
}): JSX.Element {
  const activeGroup = props.active?.group;
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  return (
    <nav className="dx-nav" aria-label={`${props.section.title} topics`}>
      <h2>{props.section.title}</h2>
      {props.section.groups.map((group) => {
        const open = !closed.has(group.id) || group.id === activeGroup;
        return (
          <div key={group.id} className="dx-group">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`dx-group-${group.id}`}
              onClick={() => {
                setClosed((previous) => {
                  const next = new Set(previous);
                  if (next.has(group.id)) next.delete(group.id);
                  else next.add(group.id);
                  return next;
                });
              }}
            >
              <svg
                className="dx-chev"
                viewBox="0 0 16 16"
                width="14"
                height="14"
                aria-hidden="true"
                focusable="false"
              >
                <path
                  d="M6 3.5 10.5 8 6 12.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {group.title}
            </button>
            {open ? (
              <ul id={`dx-group-${group.id}`}>
                {group.articles.map((id) => {
                  const article = props.content.articles[id];
                  if (article === undefined) return null;
                  const current = props.active?.id === id;
                  return (
                    <li key={id}>
                      <a
                        href={hrefOf(article)}
                        aria-current={current ? 'page' : undefined}
                        onClick={(event) => {
                          event.preventDefault();
                          props.navigate(hrefOf(article));
                        }}
                      >
                        {article.title}
                      </a>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}

interface TocItem {
  readonly id: string;
  readonly text: string;
  readonly level: number;
}

function tocOf(article: Article, blocks: readonly Block[], content: DocsContent): TocItem[] {
  const items: TocItem[] = blocks.flatMap((block) =>
    block.t === 'h' && block.level <= 3
      ? [{ id: block.id, text: block.text, level: block.level }]
      : [],
  );
  if (article.kind === 'api' && article.module !== undefined) {
    for (const group of apiGroups(content, article.module)) {
      items.push({ id: `api-${group.kind}`, text: group.title, level: 2 });
    }
  }
  return items;
}

function Toc(props: {
  readonly items: readonly TocItem[];
  readonly article: string;
}): JSX.Element | null {
  const [active, setActive] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (props.items.length === 0) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const first = visible[0];
        if (first !== undefined) setActive(first.target.id);
      },
      { rootMargin: '-80px 0px -65% 0px' },
    );
    for (const item of props.items) {
      const element = document.getElementById(item.id);
      if (element !== null) observer.observe(element);
    }
    return () => {
      observer.disconnect();
    };
  }, [props.items, props.article]);
  if (props.items.length === 0) return null;
  return (
    <nav className="dx-toc" aria-label="On this page">
      <h2>On this page</h2>
      <ul>
        {props.items.map((item) => (
          <li key={item.id} className={`dx-l${String(item.level)}`}>
            <a
              href={`#${item.id}`}
              aria-current={active === item.id ? 'location' : undefined}
              onClick={(event) => {
                event.preventDefault();
                document.getElementById(item.id)?.scrollIntoView({ block: 'start' });
                window.history.replaceState(null, '', `#${item.id}`);
                setActive(item.id);
              }}
            >
              {item.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ArticleView(props: {
  readonly content: DocsContent;
  readonly article: Article;
  readonly navigate: (href: string) => void;
  readonly hash: string;
}): JSX.Element {
  const { content, article } = props;
  const parsed = useMemo(() => parseMarkdown(article.body), [article.body]);
  const items = useMemo(
    () => tocOf(article, parsed.blocks, content),
    [article, parsed.blocks, content],
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (props.hash !== '') {
      const element = document.getElementById(props.hash.slice(1));
      if (element !== null) {
        element.scrollIntoView({ block: 'start' });
        return;
      }
    }
    window.scrollTo(0, 0);
    if (!first.current) heading.current?.focus();
    first.current = false;
  }, [article.id, props.hash]);
  const ctx: RenderContext = useMemo(
    () => ({
      content,
      navigate: props.navigate,
      directive: (name: string): ReactNode =>
        name === 'ui-map' ? (
          <UiMap
            articleHref={(id) => {
              const target = content.articles[id];
              return target === undefined ? undefined : hrefOf(target);
            }}
            navigate={props.navigate}
          />
        ) : null,
    }),
    [content, props.navigate],
  );
  const { previous, next } = neighbours(content, article);
  const section = content.sections.find((item) => item.id === article.section);
  const sectionFirst = section === undefined ? undefined : sectionArticles(content, section)[0];
  return (
    <>
      <div className="dx-content">
        <nav className="dx-crumbs" aria-label="Breadcrumb">
          <ol>
            <li>
              <a
                href="/docs"
                onClick={(event) => {
                  event.preventDefault();
                  props.navigate('/docs');
                }}
              >
                Docs
              </a>
            </li>
            <li>
              <a
                href={sectionFirst === undefined ? '/docs' : hrefOf(sectionFirst)}
                onClick={(event) => {
                  event.preventDefault();
                  props.navigate(sectionFirst === undefined ? '/docs' : hrefOf(sectionFirst));
                }}
              >
                {section?.title ?? ''}
              </a>
            </li>
            <li>{groupOf(content, article)}</li>
            <li aria-current="page">{article.title}</li>
          </ol>
        </nav>
        <article className="dx-article">
          <h1 ref={heading} tabIndex={-1}>
            {article.title}
          </h1>
          <p className="dx-lead">{article.summary}</p>
          <Blocks blocks={parsed.blocks} ctx={ctx} />
          {article.kind === 'api' && article.module !== undefined ? (
            <ApiView module={article.module} content={content} />
          ) : null}
        </article>
        <nav className="dx-pn" aria-label="Previous and next articles">
          {previous === undefined ? (
            <span />
          ) : (
            <a
              href={hrefOf(previous)}
              rel="prev"
              onClick={(event) => {
                event.preventDefault();
                props.navigate(hrefOf(previous));
              }}
            >
              <span>Previous</span>
              {previous.title}
            </a>
          )}
          {next === undefined ? (
            <span />
          ) : (
            <a
              href={hrefOf(next)}
              rel="next"
              className="dx-next"
              onClick={(event) => {
                event.preventDefault();
                props.navigate(hrefOf(next));
              }}
            >
              <span>Next</span>
              {next.title}
            </a>
          )}
        </nav>
      </div>
      <Toc items={items} article={article.id} />
    </>
  );
}

export function DocsApp(props: { readonly content: DocsContent }): JSX.Element {
  const { content } = props;
  const { location, go } = useLocation();
  const [drawer, setDrawer] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const route = resolveRoute(content, location.pathname, location.hash);
  useEffect(() => {
    setDrawer(false);
  }, [location.pathname]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      setDrawer(false);
      menuButton.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [drawer]);
  useEffect(() => {
    document.title = `${route?.article?.title ?? 'Documentation'} - DocStudio docs`;
  }, [route?.article?.title]);
  const navigate = useCallback(
    (href: string): void => {
      go(href);
    },
    [go],
  );
  const openHit = useCallback(
    (hit: SearchHit): void => {
      const article = content.articles[hit.articleId];
      if (article === undefined) return;
      go(`${hrefOf(article)}${hit.anchor === undefined ? '' : `#${hit.anchor}`}`);
    },
    [content, go],
  );
  const section = route?.section ?? content.sections[0];
  return (
    <div className="dx-root">
      <a className="dx-skip" href="#dx-main">
        Skip to content
      </a>
      <header className="dx-top">
        <button
          type="button"
          ref={menuButton}
          className="dx-menu"
          aria-label="Toggle navigation"
          aria-expanded={drawer}
          onClick={() => {
            setDrawer((value) => !value);
          }}
        >
          Menu
        </button>
        <a
          className="dx-brand"
          href="/docs"
          onClick={(event) => {
            event.preventDefault();
            go('/docs');
          }}
        >
          DocStudio <span>Docs</span>
        </a>
        <nav className="dx-sections" aria-label="Documentation sections">
          {content.sections.map((item) => {
            const first = sectionArticles(content, item)[0];
            return (
              <a
                key={item.id}
                href={first === undefined ? '/docs' : hrefOf(first)}
                aria-current={section?.id === item.id ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  go(first === undefined ? '/docs' : hrefOf(first));
                }}
              >
                {item.title}
              </a>
            );
          })}
        </nav>
        <SearchBox content={content} onOpen={openHit} />
        <a className="dx-back" href="/">
          Back to designer
        </a>
      </header>
      {drawer ? (
        <div
          className="dx-scrim"
          aria-hidden="true"
          onClick={() => {
            setDrawer(false);
          }}
        />
      ) : null}
      <div className="dx-body">
        <aside className={drawer ? 'dx-side dx-open' : 'dx-side'}>
          <nav className="dx-sec-m" aria-label="Documentation sections">
            {content.sections.map((item) => {
              const first = sectionArticles(content, item)[0];
              return (
                <a
                  key={item.id}
                  href={first === undefined ? '/docs' : hrefOf(first)}
                  aria-current={section?.id === item.id ? 'page' : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    go(first === undefined ? '/docs' : hrefOf(first));
                  }}
                >
                  {item.title}
                </a>
              );
            })}
            <a href="/">Back to designer</a>
          </nav>
          {section === undefined ? null : (
            <Sidebar
              content={content}
              section={section}
              active={route?.article}
              navigate={navigate}
            />
          )}
        </aside>
        <main className="dx-main" id="dx-main">
          {route?.article === undefined ? (
            <div className="dx-content">
              <article className="dx-article">
                <h1>Page not found</h1>
                <p>
                  This documentation page does not exist. Go to the{' '}
                  <a
                    href="/docs"
                    onClick={(event) => {
                      event.preventDefault();
                      go('/docs');
                    }}
                  >
                    documentation home
                  </a>{' '}
                  or search for a topic.
                </p>
              </article>
            </div>
          ) : (
            <ArticleView
              content={content}
              article={route.article}
              navigate={navigate}
              hash={route.hash}
            />
          )}
        </main>
      </div>
    </div>
  );
}
