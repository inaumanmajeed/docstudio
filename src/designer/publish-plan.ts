import {
  createDefaultRegistry,
  parseComponentRef,
  parseVersion,
  validateTemplate,
  type Diagnostic,
  type JsonValue,
  type Registry,
} from '../core/index.js';
import {
  bumpVersion,
  COMPONENT_NAME,
  contentHash,
  latestVersion,
  MAX_NOTES,
  type Bump,
  type ComponentLibrary,
  type PublishOutcome,
} from './library.js';
import { referencesOf } from './references.js';

export interface PublishInput {
  readonly library: ComponentLibrary;
  readonly name: string;
  readonly template: JsonValue;
  readonly bump: Bump;
  readonly notes: string;
  readonly registry?: Registry;
}

export interface PublishPlan {
  readonly name: string;
  readonly version: string;
  readonly previous: string | undefined;
  readonly hash: string;
  readonly bump: Bump;
  readonly dependencies: readonly string[];
  readonly notes: string;
}

export type PlanResult =
  | { readonly ok: true; readonly plan: PublishPlan }
  | { readonly ok: false; readonly reason: string; readonly diagnostics: readonly Diagnostic[] };

const MAX_GRAPH_VISITS = 10_000;

function refuse(reason: string, diagnostics: readonly Diagnostic[] = []): PlanResult {
  return { ok: false, reason, diagnostics };
}

function reachesName(library: ComponentLibrary, start: readonly string[], target: string): boolean {
  const queue = [...start];
  const seen = new Set<string>(start);
  let visits = 0;
  for (
    let ref = queue.shift();
    ref !== undefined && visits < MAX_GRAPH_VISITS;
    ref = queue.shift()
  ) {
    visits += 1;
    const parsed = parseComponentRef(ref);
    if (parsed.name === target) return true;
    if (parsed.version === undefined) continue;
    const record = library.get(parsed.name, parsed.version);
    if (record === undefined) continue;
    for (const next of referencesOf(record.template)) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return false;
}

export function planPublish(input: PublishInput): PlanResult {
  if (!COMPONENT_NAME.test(input.name))
    return refuse(
      'the component name is not valid: use letters, digits, underscore or hyphen, start with a letter and use at most 64 characters',
    );
  if (input.notes.length > MAX_NOTES) return refuse('the notes are too long');
  const checked = validateTemplate(input.template, {
    registry: input.registry ?? createDefaultRegistry(),
    allowProps: true,
    allowSlots: true,
  });
  if (!checked.valid) {
    return refuse(
      'the component is not valid',
      checked.diagnostics.filter((entry) => entry.severity === 'error'),
    );
  }
  const dependencies = referencesOf(input.template);
  for (const ref of dependencies) {
    const parsed = parseComponentRef(ref);
    if (parsed.version === undefined || parseVersion(parsed.version) === undefined) {
      return refuse(`${ref} is not pinned to an exact version`);
    }
    if (input.library.get(parsed.name, parsed.version) === undefined) {
      return refuse(`${ref} is not in the library`);
    }
  }
  if (reachesName(input.library, dependencies, input.name)) {
    return refuse(`${input.name} would depend on itself`);
  }
  const summary = input.library.list().find((entry) => entry.name === input.name);
  const previous = latestVersion(summary);
  const hash = contentHash(input.template);
  if (hash === undefined) return refuse('the component could not be hashed');
  if (previous !== undefined && input.library.get(input.name, previous)?.hash === hash) {
    return refuse(`the content is unchanged since ${input.name}@${previous}`);
  }
  return {
    ok: true,
    plan: {
      name: input.name,
      version: bumpVersion(previous, input.bump),
      previous,
      hash,
      bump: input.bump,
      dependencies,
      notes: input.notes,
    },
  };
}

export function executePublish(
  library: ComponentLibrary,
  plan: PublishPlan,
  template: JsonValue,
  publishedAt: string,
): PublishOutcome {
  return library.publish({
    name: plan.name,
    version: plan.version,
    template,
    notes: plan.notes,
    publishedAt,
  });
}
