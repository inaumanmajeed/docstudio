import { createItemCursor, enterProps } from '../binding/scopes.js';
import { enterSection } from '../config/cascade.js';
import { resolveColorValue } from '../config/styles.js';
import { renderTable } from './table.js';
const NEVER = () => false;
function baseOf(node, style, id) {
    return {
        id,
        style,
        ...(node.name === undefined ? {} : { name: node.name }),
        ...(node.width === undefined ? {} : { width: node.width }),
        ...(node.height === undefined ? {} : { height: node.height }),
        ...(node.frame === undefined ? {} : { frame: node.frame }),
        ...(node.break === undefined ? {} : { break: node.break }),
    };
}
function colorOf(env, ctx, value, pointer) {
    if (value === undefined)
        return undefined;
    const diagnostics = [];
    const resolved = resolveColorValue(value, {
        tokens: ctx.config.tokens,
        locks: ctx.config.locks,
        enforceLocks: false,
        diagnostics,
    }, pointer);
    env.forward(diagnostics);
    return resolved;
}
export function renderNodes(env, nodes, ctx, out) {
    for (const node of nodes)
        renderNode(env, node, ctx, out);
}
function renderNode(env, node, ctx, out) {
    if (node.type === 'slotContent') {
        const frame = ctx.frame;
        const inner = frame === undefined
            ? ctx
            : {
                scope: frame.scope,
                config: frame.config,
                resolver: frame.resolver,
                frame: frame.outer,
                suffix: ctx.suffix,
            };
        renderNodes(env, node.children, inner, out);
        return;
    }
    if (node.when !== undefined &&
        !env.binder.condition(env.expression(node.when, `${node.origin}/when`), ctx.scope)) {
        return;
    }
    if (node.type === 'repeater') {
        renderRepeater(env, node, ctx, out);
        return;
    }
    if (!env.spend(1, node.origin))
        return;
    const id = `${node.id}${ctx.suffix}`;
    if (node.type === 'section') {
        renderSection(env, node, ctx, id, out);
        return;
    }
    const style = styleOf(env, node, ctx);
    const base = baseOf(node, style, id);
    const origin = node.origin;
    switch (node.type) {
        case 'text':
            out.push({ kind: 'text', ...base, runs: textRuns(env, node.content, origin, ctx) });
            return;
        case 'image':
            out.push({
                kind: 'image',
                ...base,
                src: node.src,
                ...(node.alt === undefined ? {} : { alt: node.alt }),
                ...(node.fit === undefined ? {} : { fit: node.fit }),
            });
            return;
        case 'divider': {
            const color = colorOf(env, ctx, node.color, `${origin}/color`);
            out.push({
                kind: 'divider',
                ...base,
                ...(node.thickness === undefined ? {} : { thickness: node.thickness }),
                ...(color === undefined ? {} : { color }),
            });
            return;
        }
        case 'shape': {
            const fill = colorOf(env, ctx, node.fill, `${origin}/fill`);
            const stroke = colorOf(env, ctx, node.stroke, `${origin}/stroke`);
            out.push({
                kind: 'shape',
                ...base,
                shape: node.shape,
                ...(fill === undefined ? {} : { fill }),
                ...(stroke === undefined ? {} : { stroke }),
                ...(node.strokeWidth === undefined ? {} : { strokeWidth: node.strokeWidth }),
                ...(node.radius === undefined ? {} : { radius: node.radius }),
            });
            return;
        }
        case 'pageNumber':
            out.push({
                kind: 'pageNumber',
                ...base,
                ...(node.format === undefined ? {} : { format: node.format }),
            });
            return;
        case 'qr':
            out.push({
                kind: 'qr',
                ...base,
                value: env.binder.bindText(env.expression(node.value, `${origin}/value`), ctx.scope).text,
                ...(node.size === undefined ? {} : { size: node.size }),
            });
            return;
        case 'barcode':
            out.push({
                kind: 'barcode',
                ...base,
                value: env.binder.bindText(env.expression(node.value, `${origin}/value`), ctx.scope).text,
                format: node.format,
            });
            return;
        case 'table': {
            const table = renderTable(env, node, ctx, style, id);
            if (table !== undefined)
                out.push(table);
            return;
        }
        case 'stack':
            out.push({
                kind: 'stack',
                ...containerOf(env, node.children, ctx, base),
                ...(node.gap === undefined ? {} : { gap: node.gap }),
                ...(node.align === undefined ? {} : { align: node.align }),
            });
            return;
        case 'row':
            out.push({
                kind: 'row',
                ...containerOf(env, node.children, ctx, base),
                ...(node.gap === undefined ? {} : { gap: node.gap }),
                ...(node.align === undefined ? {} : { align: node.align }),
                ...(node.justify === undefined ? {} : { justify: node.justify }),
            });
            return;
        case 'grid':
            out.push({
                kind: 'grid',
                ...containerOf(env, node.children, ctx, base),
                columns: node.columns,
                ...(node.gap === undefined ? {} : { gap: node.gap }),
            });
            return;
        case 'fixed':
            out.push({
                kind: 'fixed',
                ...containerOf(env, node.children, ctx, base),
                size: node.size,
            });
            return;
        case 'componentScope':
            renderComponent(env, node, ctx, base, out);
            return;
    }
}
function containerOf(env, children, ctx, base) {
    const rendered = [];
    renderNodes(env, children, ctx, rendered);
    return { ...base, children: rendered };
}
function styleOf(env, node, ctx) {
    const conditional = node.styleWhen !== undefined && node.styleWhen.length > 0;
    const resolution = ctx.resolver.resolve(node, node.origin, conditional
        ? (condition, pointer) => env.binder.condition(env.expression(condition, pointer), ctx.scope)
        : NEVER);
    env.forward(resolution.diagnostics);
    return resolution.style;
}
function textRuns(env, content, origin, ctx) {
    const runs = [];
    content.forEach((segment, index) => {
        const bound = typeof segment !== 'string';
        const text = typeof segment === 'string'
            ? segment
            : env.binder.bindText(env.expression(segment, `${origin}/content/${String(index)}`), ctx.scope).text;
        if (text === '')
            return;
        const last = runs.at(-1);
        if (last !== undefined && last.bound === bound) {
            runs[runs.length - 1] = { text: last.text + text, bound };
        }
        else {
            runs.push({ text, bound });
        }
    });
    return runs;
}
function renderSection(env, node, ctx, id, out) {
    const entry = enterSection(ctx.config, node.config, `${node.origin}/config`);
    env.forward(entry.diagnostics);
    const inner = { ...ctx, config: entry.scope, resolver: env.resolverFor(entry.scope) };
    const style = styleOf(env, node, inner);
    out.push({ kind: 'section', ...containerOf(env, node.children, inner, baseOf(node, style, id)) });
}
function renderRepeater(env, node, ctx, out) {
    const collection = env.binder.bindCollection(env.expression(node.source, `${node.origin}/source`), ctx.scope);
    const rows = collection.items;
    if (rows.length === 0) {
        renderNodes(env, node.empty ?? [], ctx, out);
        return;
    }
    const cursor = createItemCursor(ctx.scope, rows);
    for (let index = 0; index < rows.length; index += 1) {
        const inner = {
            ...ctx,
            scope: cursor.at(index),
            suffix: `${ctx.suffix}#${String(index)}`,
        };
        renderNodes(env, node.children, inner, out);
    }
}
function propsOf(env, node, ctx) {
    const props = {};
    Object.setPrototypeOf(props, null);
    for (const [name, source] of Object.entries(node.props ?? {})) {
        const expression = env.expression(source, `${node.origin}/props/${name}`);
        const value = env.binder.value(expression, ctx.scope);
        if (value !== undefined)
            props[name] = value;
    }
    return props;
}
function renderComponent(env, node, ctx, base, out) {
    const inner = {
        scope: enterProps(ctx.scope, propsOf(env, node, ctx)),
        config: ctx.config,
        resolver: ctx.resolver,
        frame: { scope: ctx.scope, config: ctx.config, resolver: ctx.resolver, outer: ctx.frame },
        suffix: ctx.suffix,
    };
    out.push({ kind: 'stack', ...containerOf(env, node.children, inner, base) });
}
