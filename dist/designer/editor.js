import { DEFAULT_LIMITS, cloneJson, isJsonValue, validateTemplate, } from '../core/index.js';
import { planCommand } from './commands.js';
import { COMPONENT_NODE_FACTORIES } from './factory.js';
import { applyPatch } from './json-patch.js';
import { buildIndex } from './model.js';
export const DEFAULT_MAX_HISTORY = 200;
export const DEFAULT_COALESCE_MS = 1000;
function errorCount(diagnostics) {
    return diagnostics.filter((diagnostic) => diagnostic.severity === 'error').length;
}
export function createEditor(options) {
    const initial = options.template;
    if (!isJsonValue(initial))
        throw new TypeError('template must be a JSON value');
    const maxHistory = Math.max(1, options.maxHistory ?? DEFAULT_MAX_HISTORY);
    const coalesceMs = options.coalesceMs ?? DEFAULT_COALESCE_MS;
    const now = options.now ?? (() => Date.now());
    const validationOptions = {
        ...(options.registry === undefined ? {} : { registry: options.registry }),
        ...(options.formatters === undefined ? {} : { formatters: options.formatters }),
        ...(options.limits === undefined ? {} : { limits: options.limits }),
        ...(options.component === true ? { allowProps: true, allowSlots: true } : {}),
    };
    const evaluate = (doc) => validateTemplate(doc, validationOptions);
    let document = cloneJson(initial);
    let validation = evaluate(document);
    let lastValid = validation.template;
    let index = buildIndex(document);
    let selection = [];
    let undoStack = [];
    let redoStack = [];
    let savedSeq = 0;
    let sequence = 0;
    let revision = 0;
    let snapshot;
    const listeners = new Set();
    const build = () => {
        const head = undoStack[undoStack.length - 1];
        return {
            document,
            template: lastValid,
            valid: validation.valid,
            diagnostics: validation.diagnostics,
            index,
            selection,
            canUndo: undoStack.length > 0,
            canRedo: redoStack.length > 0,
            dirty: (head?.seq ?? 0) !== savedSeq,
            revision,
        };
    };
    const state = () => {
        snapshot ??= build();
        return snapshot;
    };
    const publish = (patch) => {
        revision += 1;
        snapshot = undefined;
        const next = state();
        for (const listener of [...listeners])
            listener(next, patch);
    };
    const prune = (ids) => ids.filter((id) => index.entries.has(id));
    const commit = (doc) => {
        document = doc;
        validation = evaluate(doc);
        if (validation.template !== undefined)
            lastValid = validation.template;
        index = buildIndex(doc);
    };
    return {
        limits: options.limits ?? DEFAULT_LIMITS,
        component: options.component === true,
        getState: state,
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        execute(command, executeOptions = {}) {
            const plan = planCommand(document, command, {
                ...(options.factories === undefined && options.component !== true
                    ? {}
                    : { factories: options.factories ?? COMPONENT_NODE_FACTORIES }),
                ...(options.maxOps === undefined ? {} : { maxOps: options.maxOps }),
            });
            if (!plan.ok)
                return { ok: false, reason: plan.reason, diagnostics: validation.diagnostics };
            if (plan.ops.length === 0)
                return { ok: true, patch: [], changed: false };
            const applied = applyPatch(document, plan.ops);
            if (!applied.ok) {
                return { ok: false, reason: applied.reason, diagnostics: validation.diagnostics };
            }
            const next = evaluate(applied.doc);
            const worse = validation.valid
                ? !next.valid
                : errorCount(next.diagnostics) > errorCount(validation.diagnostics);
            if (worse) {
                return {
                    ok: false,
                    reason: 'the change would make the template invalid',
                    diagnostics: next.diagnostics,
                };
            }
            const before = selection;
            document = applied.doc;
            validation = next;
            if (next.template !== undefined)
                lastValid = next.template;
            index = buildIndex(document);
            selection = prune(plan.selection ?? selection);
            const at = now();
            const head = undoStack[undoStack.length - 1];
            const key = executeOptions.coalesceKey;
            redoStack = [];
            sequence += 1;
            if (head !== undefined &&
                key !== undefined &&
                head.key === key &&
                head.seq !== savedSeq &&
                at - head.at <= coalesceMs) {
                head.forward = [...head.forward, ...plan.ops];
                head.inverse = [...applied.inverse, ...head.inverse];
                head.after = selection;
                head.at = at;
                head.seq = sequence;
            }
            else {
                undoStack.push({
                    forward: [...plan.ops],
                    inverse: [...applied.inverse],
                    before,
                    after: selection,
                    key,
                    at,
                    seq: sequence,
                    label: executeOptions.label,
                });
                if (undoStack.length > maxHistory)
                    undoStack = undoStack.slice(-maxHistory);
            }
            publish(plan.ops);
            return { ok: true, patch: plan.ops, changed: true };
        },
        undo() {
            const entry = undoStack[undoStack.length - 1];
            if (entry === undefined)
                return false;
            const result = applyPatch(document, entry.inverse);
            if (!result.ok)
                return false;
            undoStack = undoStack.slice(0, -1);
            redoStack.push(entry);
            commit(result.doc);
            selection = prune(entry.before);
            publish(entry.inverse);
            return true;
        },
        redo() {
            const entry = redoStack[redoStack.length - 1];
            if (entry === undefined)
                return false;
            const result = applyPatch(document, entry.forward);
            if (!result.ok)
                return false;
            redoStack = redoStack.slice(0, -1);
            undoStack.push(entry);
            commit(result.doc);
            selection = prune(entry.after);
            publish(entry.forward);
            return true;
        },
        select(ids) {
            const next = prune(ids);
            if (next.length === selection.length && next.every((id, i) => id === selection[i]))
                return;
            selection = next;
            publish([]);
        },
        markSaved() {
            savedSeq = undoStack[undoStack.length - 1]?.seq ?? 0;
            publish([]);
        },
    };
}
