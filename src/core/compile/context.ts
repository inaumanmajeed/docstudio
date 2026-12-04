import type { StyleResolver } from '../config/styles.js';
import type { ConfigScope, ResolvedStyle } from '../config/types.js';
import type { Scope } from '../expr/evaluate.js';

export interface CallFrame {
  readonly scope: Scope;
  readonly config: ConfigScope;
  readonly resolver: StyleResolver;
  readonly outer: CallFrame | undefined;
}

export interface Ctx {
  readonly scope: Scope;
  readonly config: ConfigScope;
  readonly resolver: StyleResolver;
  readonly frame: CallFrame | undefined;
  readonly suffix: string;
  readonly inherited: ResolvedStyle | undefined;
}
