export type TokenKind = 'plain' | 'keyword' | 'string' | 'number' | 'punct' | 'type' | 'prop';

export interface Token {
  readonly kind: TokenKind;
  readonly text: string;
}

const KEYWORDS = new Set([
  'import',
  'export',
  'from',
  'const',
  'let',
  'var',
  'function',
  'return',
  'if',
  'else',
  'for',
  'of',
  'in',
  'new',
  'await',
  'async',
  'type',
  'interface',
  'extends',
  'implements',
  'throw',
  'try',
  'catch',
  'finally',
  'true',
  'false',
  'null',
  'undefined',
  'void',
  'default',
  'as',
  'readonly',
  'class',
  'typeof',
]);

const PATTERN =
  /(\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|(\s+)|([^\sA-Za-z_$\d]+)/g;

function tokenizeCode(source: string): Token[] {
  const tokens: Token[] = [];
  for (const match of source.matchAll(PATTERN)) {
    const [text, comment, string, number, word, space] = match;
    if (comment !== undefined) tokens.push({ kind: 'plain', text });
    else if (string !== undefined) tokens.push({ kind: 'string', text });
    else if (number !== undefined) tokens.push({ kind: 'number', text });
    else if (word !== undefined) {
      if (KEYWORDS.has(word)) tokens.push({ kind: 'keyword', text });
      else if (/^[A-Z]/.test(word)) tokens.push({ kind: 'type', text });
      else tokens.push({ kind: 'plain', text });
    } else if (space !== undefined) tokens.push({ kind: 'plain', text });
    else tokens.push({ kind: 'punct', text });
  }
  return tokens;
}

function tokenizeJson(source: string): Token[] {
  const tokens: Token[] = [];
  for (const match of source.matchAll(
    /("(?:[^"\\\n]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?)|(true|false|null)|([\s\S])/g,
  )) {
    const [text, string, colon, number, word] = match;
    if (string !== undefined && colon !== undefined) {
      tokens.push({ kind: 'prop', text: string }, { kind: 'punct', text: colon });
    } else if (string !== undefined) tokens.push({ kind: 'string', text: string });
    else if (number !== undefined) tokens.push({ kind: 'number', text });
    else if (word !== undefined) tokens.push({ kind: 'keyword', text });
    else tokens.push({ kind: /\s/.test(text) ? 'plain' : 'punct', text });
  }
  return tokens;
}

export function highlight(source: string, language: string): Token[] {
  if (language === 'json') return tokenizeJson(source);
  if (language === 'ts' || language === 'tsx' || language === 'js' || language === 'jsx') {
    return tokenizeCode(source);
  }
  return [{ kind: 'plain', text: source }];
}
