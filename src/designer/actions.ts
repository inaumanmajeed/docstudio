import type { JsonValue } from '../core/index.js';

export interface DocumentPayload {
  readonly template: JsonValue;
  readonly data: JsonValue;
}

export type ActionOption = boolean | { readonly label?: string };

export interface DesignerActions {
  readonly view?: ActionOption;
  readonly print?: ActionOption;
  readonly submit?: ActionOption;
}

export interface ActionHandlers {
  readonly actions?: DesignerActions;
  readonly onView?: (payload: DocumentPayload) => void;
  readonly onPrint?: (payload: DocumentPayload) => void;
  readonly onSubmit?: (payload: DocumentPayload) => void | Promise<void>;
}

export type ActionName = 'view' | 'print' | 'submit';

export interface ResolvedAction {
  readonly name: ActionName;
  readonly label: string | undefined;
}

function optionOf(
  actions: DesignerActions | undefined,
  name: ActionName,
): { readonly visible: boolean; readonly label: string | undefined } {
  const option = actions?.[name];
  if (option === false) return { visible: false, label: undefined };
  if (typeof option === 'object') return { visible: true, label: option.label };
  return { visible: true, label: undefined };
}

export function resolveActions(
  handlers: ActionHandlers,
  componentMode: boolean,
): readonly ResolvedAction[] {
  const requested =
    handlers.actions !== undefined ||
    handlers.onView !== undefined ||
    handlers.onPrint !== undefined ||
    handlers.onSubmit !== undefined;
  if (!requested) return [];
  const result: ResolvedAction[] = [];
  const view = optionOf(handlers.actions, 'view');
  const print = optionOf(handlers.actions, 'print');
  const submit = optionOf(handlers.actions, 'submit');
  if (!componentMode && view.visible) result.push({ name: 'view', label: view.label });
  if (!componentMode && print.visible) result.push({ name: 'print', label: print.label });
  if (handlers.onSubmit !== undefined && submit.visible) {
    result.push({ name: 'submit', label: submit.label });
  }
  return result;
}
