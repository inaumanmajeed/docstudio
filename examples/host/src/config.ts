export interface HostConfig {
  readonly port: number;
  readonly host: string;
  readonly dataDirectory: string;
  readonly apiToken: string | undefined;
  readonly pdfConcurrency: number;
  readonly pdfQueue: number;
  readonly pdfTimeoutMs: number;
  readonly noSandbox: boolean;
  readonly shutdownGraceMs: number;
  readonly appBundlePath: string | undefined;
}

export type ConfigResult =
  | { readonly ok: true; readonly config: HostConfig }
  | { readonly ok: false; readonly errors: readonly string[] };

export type Environment = Readonly<Record<string, string | undefined>>;

const MIN_TOKEN_CHARS = 16;
const MAX_TOKEN_CHARS = 256;

function integer(
  env: Environment,
  name: string,
  fallback: number,
  min: number,
  max: number,
  errors: string[],
): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  if (!/^[0-9]{1,9}$/.test(raw)) {
    errors.push(`${name} must be an integer from ${String(min)} to ${String(max)}`);
    return fallback;
  }
  const value = Number(raw);
  if (value < min || value > max) {
    errors.push(`${name} must be an integer from ${String(min)} to ${String(max)}`);
    return fallback;
  }
  return value;
}

function flag(env: Environment, name: string, errors: string[]): boolean {
  const raw = env[name];
  if (raw === undefined || raw === '' || raw === 'false') return false;
  if (raw === 'true') return true;
  errors.push(`${name} must be true or false`);
  return false;
}

export function parseConfig(env: Environment): ConfigResult {
  const errors: string[] = [];
  const port = integer(env, 'PORT', 8080, 1, 65535, errors);
  const host = env['HOST'] === undefined || env['HOST'] === '' ? '127.0.0.1' : env['HOST'];
  if (!/^[A-Za-z0-9.:-]{1,253}$/.test(host)) errors.push('HOST is not a valid address');
  const dataDirectory = env['DATA_DIR'];
  if (dataDirectory === undefined || dataDirectory === '') errors.push('DATA_DIR is required');
  const token = env['API_TOKEN'];
  if (token !== undefined && token !== '') {
    if (token.length < MIN_TOKEN_CHARS || token.length > MAX_TOKEN_CHARS) {
      errors.push(
        `API_TOKEN must be ${String(MIN_TOKEN_CHARS)} to ${String(MAX_TOKEN_CHARS)} characters`,
      );
    }
    if (!/^[\x21-\x7e]+$/.test(token)) errors.push('API_TOKEN must be visible ASCII');
  }
  const pdfConcurrency = integer(env, 'PDF_CONCURRENCY', 2, 1, 16, errors);
  const pdfQueue = integer(env, 'PDF_QUEUE', 16, 0, 1000, errors);
  const pdfTimeoutMs = integer(env, 'PDF_TIMEOUT_MS', 60_000, 1000, 300_000, errors);
  const noSandbox = flag(env, 'CHROMIUM_NO_SANDBOX', errors);
  const shutdownGraceMs = integer(env, 'SHUTDOWN_GRACE_MS', 20_000, 0, 120_000, errors);
  const appBundlePath = env['APP_BUNDLE'] === '' ? undefined : env['APP_BUNDLE'];
  if (errors.length > 0 || dataDirectory === undefined) return { ok: false, errors };
  return {
    ok: true,
    config: {
      port,
      host,
      dataDirectory,
      apiToken: token === undefined || token === '' ? undefined : token,
      pdfConcurrency,
      pdfQueue,
      pdfTimeoutMs,
      noSandbox,
      shutdownGraceMs,
      appBundlePath,
    },
  };
}
