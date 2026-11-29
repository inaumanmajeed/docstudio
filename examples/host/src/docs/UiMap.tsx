import { useEffect, useState, type JSX } from 'react';

export interface UiRegion {
  readonly id: string;
  readonly label: string;
  readonly article: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface UiMapData {
  readonly image: string;
  readonly width: number;
  readonly height: number;
  readonly regions: readonly UiRegion[];
}

function isRegion(value: unknown): value is UiRegion {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'id') === 'string' &&
    typeof Reflect.get(value, 'label') === 'string' &&
    typeof Reflect.get(value, 'article') === 'string' &&
    typeof Reflect.get(value, 'x') === 'number' &&
    typeof Reflect.get(value, 'y') === 'number' &&
    typeof Reflect.get(value, 'w') === 'number' &&
    typeof Reflect.get(value, 'h') === 'number'
  );
}

export function parseUiMap(value: unknown): UiMapData | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const image: unknown = Reflect.get(value, 'image');
  const width: unknown = Reflect.get(value, 'width');
  const height: unknown = Reflect.get(value, 'height');
  const regions: unknown = Reflect.get(value, 'regions');
  if (typeof image !== 'string' || typeof width !== 'number' || typeof height !== 'number')
    return undefined;
  if (!Array.isArray(regions)) return undefined;
  return { image, width, height, regions: regions.filter(isRegion) };
}

export function UiMap(props: {
  readonly articleHref: (article: string) => string | undefined;
  readonly navigate: (href: string) => void;
}): JSX.Element {
  const [data, setData] = useState<UiMapData | undefined>(undefined);
  const [active, setActive] = useState<string | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    void fetch('/docs/assets/ui-map.json')
      .then((response) => response.json())
      .then((json: unknown) => {
        if (!cancelled) setData(parseUiMap(json));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  if (data === undefined) return <p className="dx-muted">Loading the interface map.</p>;
  return (
    <figure className="dx-uimap">
      <div
        className="dx-uimap-stage"
        style={{ aspectRatio: `${String(data.width)} / ${String(data.height)}` }}
      >
        <img
          src={`/docs/assets/${data.image}`}
          alt="The DocStudio designer with its regions numbered"
        />
        {data.regions.map((region, index) => (
          <a
            key={region.id}
            className={`dx-uimap-region${active === region.id ? ' dx-active' : ''}`}
            href={props.articleHref(region.article) ?? '#'}
            style={{
              left: `${String((region.x / data.width) * 100)}%`,
              top: `${String((region.y / data.height) * 100)}%`,
              width: `${String((region.w / data.width) * 100)}%`,
              height: `${String((region.h / data.height) * 100)}%`,
            }}
            aria-label={region.label}
            onMouseEnter={() => {
              setActive(region.id);
            }}
            onMouseLeave={() => {
              setActive(undefined);
            }}
            onFocus={() => {
              setActive(region.id);
            }}
            onBlur={() => {
              setActive(undefined);
            }}
            onClick={(event) => {
              const href = props.articleHref(region.article);
              if (href === undefined) return;
              event.preventDefault();
              props.navigate(href);
            }}
          >
            <span>{String(index + 1)}</span>
          </a>
        ))}
      </div>
      <figcaption>
        <ol>
          {data.regions.map((region) => (
            <li key={region.id} className={active === region.id ? 'dx-active' : undefined}>
              <a
                href={props.articleHref(region.article) ?? '#'}
                onClick={(event) => {
                  const href = props.articleHref(region.article);
                  if (href === undefined) return;
                  event.preventDefault();
                  props.navigate(href);
                }}
              >
                {region.label}
              </a>
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}
