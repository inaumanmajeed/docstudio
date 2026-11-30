import { createRoot } from 'react-dom/client';
import {
  DEFAULT_LIMITS,
  createDefaultRegistry,
  createMigrationRegistry,
  isJsonValue,
  type DataSchema,
  type JsonObject,
  type JsonValue,
} from '../../src/core/index.js';
import {
  Designer,
  createEditor,
  createMemoryLibrary,
  prepareTemplate,
  type Editor,
  type CatalogEntry,
  type DesignerActions,
  type DocumentPayload,
  type PublishedComponent,
} from '../../src/designer/index.js';

interface BootMigration {
  readonly from: string;
  readonly to: string;
  readonly add: Record<string, JsonValue>;
  readonly throws?: boolean;
}

interface Boot {
  readonly template: unknown;
  readonly data: unknown;
  readonly direction: 'ltr' | 'rtl';
  readonly maxTemplateNodes?: number;
  readonly dataSchema?: DataSchema;
  readonly previewRows?: number;
  readonly library?: PublishedComponent[];
  readonly mode?: 'template' | 'component';
  readonly sampleProps?: JsonValue;
  readonly migrations?: BootMigration[];
  readonly readOnly?: boolean;
  readonly initialFit?: 'width' | 'page';
  readonly catalog?: CatalogEntry[];
  readonly themes?: string[];
  readonly actions?: DesignerActions;
  readonly handlers?: {
    readonly submit?: 'ok' | 'fail' | 'slow';
    readonly view?: boolean;
    readonly print?: boolean;
  };
}

declare global {
  var __prints: string[] | undefined;
  var __submitted: DocumentPayload[] | undefined;
  var __viewed: DocumentPayload[] | undefined;
  var __printRequested: DocumentPayload[] | undefined;
  var __boot: Boot | undefined;
  var __editor: Editor | undefined;
  var __sampleChanges: unknown[] | undefined;
  var __published: PublishedComponent[] | undefined;
  var __setNodeValue: ((id: string, key: string, text: string) => boolean) | undefined;
}

globalThis.__submitted = [];
globalThis.__viewed = [];
globalThis.__printRequested = [];
const boot = globalThis.__boot;
const mountPoint = document.getElementById('root');
if (boot === undefined || mountPoint === null) throw new Error('harness is not configured');

const registry = createDefaultRegistry();
const library = boot.library === undefined ? undefined : createMemoryLibrary(boot.library);
const migrations =
  boot.migrations === undefined
    ? undefined
    : createMigrationRegistry(
        boot.migrations.map((entry) => ({
          from: entry.from,
          to: entry.to,
          apply: (input: JsonObject): JsonObject => {
            if (entry.throws === true) throw new Error('migration failed');
            return { ...input, ...entry.add };
          },
        })),
      );

const migration =
  migrations === undefined ? undefined : prepareTemplate(boot.template, migrations, registry);

const editor = createEditor({
  template: boot.template,
  registry,
  ...(boot.mode === 'component' ? { component: true } : {}),
  ...(boot.maxTemplateNodes === undefined
    ? {}
    : { limits: { ...DEFAULT_LIMITS, maxTemplateNodes: boot.maxTemplateNodes } }),
});
globalThis.__editor = editor;
globalThis.__sampleChanges = [];
globalThis.__published = [];
globalThis.__setNodeValue = (id, key, text) => {
  const parsed: unknown = JSON.parse(text);
  if (!isJsonValue(parsed)) return false;
  return editor.execute({
    kind: 'set',
    target: { kind: 'node', id },
    path: [key],
    value: parsed,
  }).ok;
};

createRoot(mountPoint).render(
  <Designer
    editor={editor}
    registry={registry}
    sampleData={boot.data}
    direction={boot.direction}
    {...(boot.dataSchema === undefined ? {} : { dataSchema: boot.dataSchema })}
    {...(boot.previewRows === undefined ? {} : { previewRows: boot.previewRows })}
    {...(library === undefined ? {} : { library })}
    {...(migrations === undefined ? {} : { migrations })}
    {...(migration === undefined ? {} : { migration })}
    {...(boot.sampleProps === undefined ? {} : { sampleProps: boot.sampleProps })}
    onSampleDataChange={(value) => {
      globalThis.__sampleChanges?.push(value);
    }}
    {...(boot.catalog === undefined ? {} : { catalog: { entries: () => boot.catalog ?? [] } })}
    {...(boot.themes === undefined ? {} : { themes: boot.themes })}
    {...(boot.actions === undefined ? {} : { actions: boot.actions })}
    {...(boot.handlers?.submit === undefined
      ? {}
      : {
          onSubmit: (payload: DocumentPayload) => {
            globalThis.__submitted?.push(payload);
            const mode = boot.handlers?.submit;
            if (mode === 'fail') return Promise.reject(new Error('rejected'));
            if (mode === 'slow') {
              return new Promise<void>((resolve) => {
                setTimeout(resolve, 600);
              });
            }
            return undefined;
          },
        })}
    {...(boot.handlers?.view === true
      ? {
          onView: (payload: DocumentPayload) => {
            globalThis.__viewed?.push(payload);
          },
        }
      : {})}
    {...(boot.handlers?.print === true
      ? {
          onPrint: (payload: DocumentPayload) => {
            globalThis.__printRequested?.push(payload);
          },
        }
      : {})}
    {...(boot.readOnly === true ? { readOnly: true } : {})}
    {...(boot.initialFit === undefined ? {} : { initialFit: boot.initialFit })}
    onPublish={(published) => {
      globalThis.__published?.push(published);
    }}
  />,
);
