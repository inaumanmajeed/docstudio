import { writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

export const MODULES = ['core', 'render', 'designer', 'pdf', 'server', 'root'] as const;
export type ModuleName = (typeof MODULES)[number];

export type SymbolKind = 'function' | 'const' | 'class' | 'interface' | 'type';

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
  readonly kind: SymbolKind;
  readonly declaration: string;
  readonly signatures: readonly ApiSignature[];
}

export type ApiData = Readonly<Record<ModuleName, readonly ApiSymbol[]>>;

const root = join(import.meta.dirname, '..', '..');
const FLAGS: ts.TypeFormatFlags =
  ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope;

function kindOf(symbol: ts.Symbol): SymbolKind {
  if (symbol.flags & ts.SymbolFlags.Function) return 'function';
  if (symbol.flags & ts.SymbolFlags.Class) return 'class';
  if (symbol.flags & ts.SymbolFlags.Interface) return 'interface';
  if (symbol.flags & ts.SymbolFlags.TypeAlias) return 'type';
  return 'const';
}

function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function signatureOf(checker: ts.TypeChecker, name: string, signature: ts.Signature): ApiSignature {
  const parameters = signature.getParameters().map((parameter) => {
    const declaration = parameter.valueDeclaration;
    const type = checker.getTypeOfSymbolAtLocation(
      parameter,
      declaration ?? signature.getDeclaration(),
    );
    const optional =
      declaration !== undefined && ts.isParameter(declaration)
        ? declaration.questionToken !== undefined || declaration.initializer !== undefined
        : false;
    return {
      name: parameter.getName(),
      type: normalize(checker.typeToString(type, undefined, FLAGS)),
      optional,
    };
  });
  const returns = normalize(checker.typeToString(signature.getReturnType(), undefined, FLAGS));
  const generics = (signature.typeParameters ?? []).map((item) => item.symbol.getName());
  const head = generics.length === 0 ? name : `${name}<${generics.join(', ')}>`;
  const list = parameters
    .map((item) => `${item.name}${item.optional ? '?' : ''}: ${item.type}`)
    .join(', ');
  return { text: `${head}(${list}): ${returns}`, parameters, returns };
}

function declarationText(symbol: ts.Symbol): string {
  const declarations = symbol.getDeclarations() ?? [];
  const first = declarations[0];
  if (first === undefined) return '';
  return first.getText().replace(/\r\n/g, '\n');
}

function collect(moduleName: ModuleName): ApiSymbol[] {
  const config = ts.readConfigFile(join(root, 'tsconfig.json'), (path) => ts.sys.readFile(path));
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
  const entry =
    moduleName === 'root'
      ? join(root, 'src', 'index.ts')
      : join(root, 'src', moduleName, 'index.ts');
  const program = ts.createProgram([entry], { ...parsed.options, noEmit: true });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(entry);
  if (source === undefined) throw new Error(`missing ${entry}`);
  const moduleSymbol = checker.getSymbolAtLocation(source);
  if (moduleSymbol === undefined) throw new Error(`no module symbol for ${entry}`);
  const result: ApiSymbol[] = [];
  for (const exported of checker.getExportsOfModule(moduleSymbol)) {
    const real =
      exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
    if (
      moduleName === 'root' &&
      !(real.declarations ?? []).some((item) =>
        item.getSourceFile().fileName.endsWith('/src/document.ts'),
      )
    ) {
      continue;
    }
    const kind = kindOf(real);
    const name = exported.getName();
    let signatures: ApiSignature[] = [];
    let declaration = '';
    if (kind === 'function') {
      const type = checker.getTypeOfSymbol(real);
      signatures = type.getCallSignatures().map((item) => signatureOf(checker, name, item));
    } else if (kind === 'const') {
      const type = checker.getTypeOfSymbol(real);
      const calls = type.getCallSignatures();
      if (calls.length > 0) signatures = calls.map((item) => signatureOf(checker, name, item));
      else
        declaration = `const ${name}: ${normalize(checker.typeToString(type, undefined, FLAGS)).slice(0, 600)}`;
    } else {
      declaration = declarationText(real);
    }
    result.push({ name, kind, declaration, signatures });
  }
  return result.sort((a, b) => a.name.localeCompare(b.name));
}

export function extractApi(): ApiData {
  return {
    core: collect('core'),
    render: collect('render'),
    designer: collect('designer'),
    pdf: collect('pdf'),
    server: collect('server'),
    root: collect('root'),
  };
}

export function apiFile(): string {
  return join(root, 'docs', 'center', 'api.generated.json');
}

export function serialize(data: ApiData): string {
  return `${JSON.stringify(data, null, 1)}\n`;
}

export function readCommitted(): string {
  return readFileSync(apiFile(), 'utf8');
}

if (process.argv[1] !== undefined && process.argv[1].endsWith('extract-api.ts')) {
  writeFileSync(apiFile(), serialize(extractApi()));
  process.stdout.write(`wrote ${apiFile()}\n`);
}
