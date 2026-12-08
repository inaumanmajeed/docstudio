import { createCollector, createDiagnostic, type Diagnostic } from '../diagnostics.js';
import { createDefaultRegistry } from '../registry/builtins.js';
import type { Registry } from '../registry/types.js';
import { DEFAULT_LIMITS, type Limits } from '../limits.js';
import { appendPointer } from '../pointer.js';
import { PATTERNS } from '../template/schema.js';
import { exprOfSegment, exprPointerOfSegment } from '../template/text-segment.js';
import type {
  FieldListNode,
  TableCell,
  TableNode,
  Template,
  TemplateNode,
} from '../template/types.js';
import {
  checkExpression,
  deeper,
  type ExpressionCheck,
  type ScopeContext,
} from './semantic-expressions.js';

const ASSET_REFERENCE = new RegExp(PATTERNS.assetReference);

export interface SemanticOptions {
  readonly limits?: Limits;
  readonly registry?: Registry;
  readonly formatters?: ReadonlyMap<string, unknown>;
  readonly allowProps?: boolean;
  readonly allowSlots?: boolean;
}

interface Pending {
  readonly node: TemplateNode;
  readonly pointer: string;
  readonly context: ScopeContext;
  readonly parentType: string;
}

export function validateTemplateSemantics(
  template: Template,
  options: SemanticOptions = {},
): readonly Diagnostic[] {
  const limits = options.limits ?? DEFAULT_LIMITS;
  const registry = options.registry ?? createDefaultRegistry();
  const collector = createCollector(limits.maxDiagnostics);
  const formatterNames =
    options.formatters === undefined ? undefined : new Set(options.formatters.keys());
  const check: ExpressionCheck = { limits, collector, knownFormatters: formatterNames };
  const top: ScopeContext = {
    depth: 0,
    index: false,
    rows: false,
    props: options.allowProps === true,
    aliases: new Set<string>(),
  };
  const firstSeen = new Map<string, string>();
  const importedRefs = new Set<string>();
  const usedRefs = new Set<string>();
  const aliases = new Map<string, string>();

  const addError = (code: Diagnostic['code'], message: string, pointer: string): void => {
    collector.add(createDiagnostic(code, 'error', message, pointer));
  };

  (template.imports ?? []).forEach((entry, index) => {
    const pointer = appendPointer('/imports', index);
    importedRefs.add(entry.ref);
    const earlier = aliases.get(entry.alias);
    if (earlier !== undefined) {
      addError(
        'DUPLICATE_ID',
        `import alias "${entry.alias}" is already used at ${earlier}`,
        pointer,
      );
    } else {
      aliases.set(entry.alias, pointer);
    }
  });

  const stack: Pending[] = [];
  const pushAll = (
    nodes: readonly TemplateNode[],
    pointer: string,
    context: ScopeContext,
    parentType: string,
  ): void => {
    for (let i = nodes.length - 1; i >= 0; i -= 1) {
      const node = nodes[i];
      if (node !== undefined) {
        stack.push({ node, pointer: appendPointer(pointer, i), context, parentType });
      }
    }
  };
  const regions = [
    ['header', template.page?.header],
    ['footer', template.page?.footer],
  ] as const;
  for (const [name, region] of regions) {
    if (region !== undefined) {
      pushAll(
        region.children,
        appendPointer(appendPointer('/page', name), 'children'),
        top,
        'page',
      );
    }
  }
  const regionIds = new Map<string, string>();
  (template.page?.regions ?? []).forEach((entry, index) => {
    const pointer = appendPointer('/page/regions', index);
    const earlier = regionIds.get(entry.id);
    if (earlier !== undefined) {
      addError(
        'DUPLICATE_ID',
        `page region id "${entry.id}" is already used at ${earlier}`,
        appendPointer(pointer, 'id'),
      );
    } else {
      regionIds.set(entry.id, pointer);
    }
    pushAll(entry.children, appendPointer(pointer, 'children'), top, 'page');
  });
  const watermark = template.page?.watermark;
  if (watermark !== undefined) {
    watermark.text.forEach((segment, index) => {
      const itemPointer = appendPointer('/page/watermark/text', index);
      checkExpression(
        check,
        exprOfSegment(segment),
        exprPointerOfSegment(segment, itemPointer),
        top,
      );
    });
  }
  pushAll(template.body, '/body', top, 'body');

  while (stack.length > 0) {
    const next = stack.pop();
    if (next === undefined) break;
    const { node, pointer, context, parentType } = next;
    const earlier = firstSeen.get(node.id);
    if (earlier === undefined) firstSeen.set(node.id, pointer);
    else
      addError(
        'DUPLICATE_ID',
        `node id "${node.id}" is already used at ${earlier}`,
        appendPointer(pointer, 'id'),
      );

    if (node.type !== 'component' && !registry.has(node.type)) {
      addError(
        'UNKNOWN_COMPONENT',
        `no definition for node type "${node.type}"`,
        appendPointer(pointer, 'type'),
      );
    }
    if (node.frame !== undefined && parentType !== 'fixed') {
      addError(
        'FRAME_OUTSIDE_FIXED',
        'frame is only allowed on direct children of a fixed region',
        appendPointer(pointer, 'frame'),
      );
    }
    if (node.frame === undefined && parentType === 'fixed') {
      collector.add(
        createDiagnostic(
          'FRAME_MISSING',
          'warning',
          'a child of a fixed region has no frame and is placed at the origin',
          pointer,
        ),
      );
    }
    if (node.styleRef !== undefined && !Object.hasOwn(template.styles ?? {}, node.styleRef)) {
      collector.add(
        createDiagnostic(
          'UNKNOWN_STYLE',
          'warning',
          `style "${node.styleRef}" is not defined in this template`,
          appendPointer(pointer, 'styleRef'),
        ),
      );
    }
    if (node.when !== undefined)
      checkExpression(check, node.when, appendPointer(pointer, 'when'), context);
    (node.styleWhen ?? []).forEach((entry, index) => {
      checkExpression(
        check,
        entry.when,
        appendPointer(appendPointer(pointer, 'styleWhen'), index) + '/when',
        context,
      );
    });

    switch (node.type) {
      case 'text':
        node.content.forEach((segment, index) => {
          const itemPointer = appendPointer(appendPointer(pointer, 'content'), index);
          checkExpression(
            check,
            exprOfSegment(segment),
            exprPointerOfSegment(segment, itemPointer),
            context,
          );
        });
        break;
      case 'stack':
      case 'row':
      case 'grid':
      case 'section':
        pushAll(node.children, appendPointer(pointer, 'children'), context, node.type);
        break;
      case 'fixed':
        pushAll(node.children, appendPointer(pointer, 'children'), context, 'fixed');
        break;
      case 'repeater':
        checkExpression(check, node.source, appendPointer(pointer, 'source'), context);
        pushAll(
          node.children,
          appendPointer(pointer, 'children'),
          deeper(context, node.as),
          'repeater',
        );
        pushAll(node.empty ?? [], appendPointer(pointer, 'empty'), context, 'repeater');
        break;
      case 'table':
        if (node.source !== undefined) {
          checkExpression(check, node.source, appendPointer(pointer, 'source'), context);
        }
        checkTable(node, pointer, context, check, addError);
        break;
      case 'qr':
      case 'barcode':
        checkExpression(check, node.value, appendPointer(pointer, 'value'), context);
        break;
      case 'fieldList':
        checkFieldList(node, pointer, context, check, addError);
        break;
      case 'checkbox':
        checkExpression(check, node.checked, appendPointer(pointer, 'checked'), context);
        break;
      case 'component':
        usedRefs.add(node.ref);
        if (!importedRefs.has(node.ref)) {
          addError(
            'UNKNOWN_COMPONENT',
            `component "${node.ref}" is not imported`,
            appendPointer(pointer, 'ref'),
          );
        }
        for (const [slot, children] of Object.entries(node.slots ?? {})) {
          pushAll(
            children,
            appendPointer(appendPointer(pointer, 'slots'), slot),
            context,
            'component',
          );
        }
        break;
      case 'image':
        checkExpression(check, node.src, appendPointer(pointer, 'src'), context);
        if (typeof node.src !== 'object' || node.src === null) {
          if (typeof node.src !== 'string' || !ASSET_REFERENCE.test(node.src)) {
            addError(
              'ASSET_REJECTED',
              'the image source is not an asset identifier or an https address',
              appendPointer(pointer, 'src'),
            );
          }
        }
        break;
      case 'divider':
      case 'shape':
      case 'pageNumber':
      case 'icon':
        break;
      case 'slot':
        if (options.allowSlots !== true) {
          addError(
            'SCOPE_VIOLATION',
            'a slot is only valid inside a component template',
            appendPointer(pointer, 'slot'),
          );
        }
        break;
    }
  }

  (template.imports ?? []).forEach((entry, index) => {
    if (!usedRefs.has(entry.ref)) {
      collector.add(
        createDiagnostic(
          'UNUSED_IMPORT',
          'warning',
          `import "${entry.alias}" is never used`,
          appendPointer('/imports', index),
        ),
      );
    }
  });
  return collector.list();
}

function checkTable(
  node: TableNode,
  pointer: string,
  context: ScopeContext,
  check: ExpressionCheck,
  addError: (code: Diagnostic['code'], message: string, pointer: string) => void,
): void {
  const row = deeper(context);
  const columnsPointer = appendPointer(pointer, 'columns');
  const seen = new Map<string, number>();
  let percent = 0;
  node.columns.forEach((column, index) => {
    const at = appendPointer(columnsPointer, index);
    const first = seen.get(column.id);
    if (first === undefined) seen.set(column.id, index);
    else
      addError(
        'INVALID_TABLE',
        `column id "${column.id}" repeats column ${String(first)}`,
        appendPointer(at, 'id'),
      );
    if (column.cell !== undefined)
      checkExpression(check, column.cell, appendPointer(at, 'cell'), row);
    if (column.visible !== undefined) {
      checkExpression(check, column.visible, appendPointer(at, 'visible'), {
        ...context,
        rows: true,
      });
    }
    if (column.width?.mode === 'percent') percent += column.width.value ?? 0;
  });
  if (percent > 100) {
    addError(
      'INVALID_TABLE',
      `percent column widths add up to ${String(percent)}, above 100`,
      columnsPointer,
    );
  }
  const staticContext: ScopeContext = { ...context, rows: true };
  const checkStaticRows = (
    key: 'rows' | 'footer',
    rows: readonly { readonly cells: readonly TableCell[] }[],
  ): void => {
    rows.forEach((staticRow, rowIndex) => {
      const rowPointer = appendPointer(
        appendPointer(appendPointer(pointer, key), rowIndex),
        'cells',
      );
      let span = 0;
      staticRow.cells.forEach((cell, cellIndex) => {
        const at = appendPointer(rowPointer, cellIndex);
        span += cell.span ?? 1;
        if (cell.text === undefined && cell.expr === undefined) {
          check.collector.add(
            createDiagnostic(
              'INVALID_TABLE',
              'warning',
              `${key === 'rows' ? 'row' : 'footer'} cell has neither text nor expression`,
              at,
            ),
          );
        }
        if (cell.expr !== undefined)
          checkExpression(check, cell.expr, appendPointer(at, 'expr'), staticContext);
      });
      if (span > node.columns.length) {
        addError(
          'INVALID_TABLE',
          `${key === 'rows' ? 'row' : 'footer row'} spans ${String(span)} columns, the table has ${String(node.columns.length)}`,
          rowPointer,
        );
      }
    });
  };
  checkStaticRows('rows', node.rows ?? []);
  checkStaticRows('footer', node.footer ?? []);
}

function checkFieldList(
  node: FieldListNode,
  pointer: string,
  context: ScopeContext,
  check: ExpressionCheck,
  addError: (code: Diagnostic['code'], message: string, pointer: string) => void,
): void {
  const itemsPointer = appendPointer(pointer, 'items');
  const seen = new Map<string, number>();
  node.items.forEach((item, index) => {
    const at = appendPointer(itemsPointer, index);
    const first = seen.get(item.id);
    if (first === undefined) seen.set(item.id, index);
    else
      addError(
        'DUPLICATE_ID',
        `field list item id "${item.id}" repeats item ${String(first)}`,
        appendPointer(at, 'id'),
      );
    item.label.forEach((segment, segmentIndex) => {
      const itemPointer = appendPointer(appendPointer(at, 'label'), segmentIndex);
      checkExpression(
        check,
        exprOfSegment(segment),
        exprPointerOfSegment(segment, itemPointer),
        context,
      );
    });
    checkExpression(check, item.value, appendPointer(at, 'value'), context);
  });
}
