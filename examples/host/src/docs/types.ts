export type SectionId = 'ui-architecture' | 'user-guide' | 'developer';

export interface ArticleMeta {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly keywords: readonly string[];
  readonly section: SectionId;
  readonly group: string;
  readonly kind: 'markdown' | 'api';
  readonly module?: string;
  readonly source?: string;
}

export interface Article extends ArticleMeta {
  readonly body: string;
}

export interface GroupMeta {
  readonly id: string;
  readonly title: string;
  readonly articles: readonly string[];
}

export interface SectionMeta {
  readonly id: SectionId;
  readonly title: string;
  readonly summary: string;
  readonly groups: readonly GroupMeta[];
}

export interface ApiParameter {
  readonly name: string;
  readonly type: string;
  readonly optional: boolean;
}

export interface ApiSignature {
  readonly text: string;
  readonly parameters: readonly ApiParameter[];
  readonly returns: string;
}

export interface ApiSymbol {
  readonly name: string;
  readonly kind: 'function' | 'const' | 'class' | 'interface' | 'type';
  readonly declaration: string;
  readonly signatures: readonly ApiSignature[];
}

export interface ApiNote {
  readonly purpose?: string;
  readonly errors?: string;
  readonly example?: string;
}

export interface DocsContent {
  readonly sections: readonly SectionMeta[];
  readonly articles: Readonly<Record<string, Article>>;
  readonly api: Readonly<Record<string, readonly ApiSymbol[]>>;
  readonly notes: Readonly<Record<string, Readonly<Record<string, ApiNote>>>>;
  readonly defaults: Readonly<Record<string, string>>;
  readonly snippets: Readonly<Record<string, string>>;
  readonly fileToArticle: Readonly<Record<string, string>>;
}
