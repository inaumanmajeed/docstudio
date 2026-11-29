import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const app = join(root, 'examples', 'integration', 'medical-report-studio');
const vendor = join(app, '.vendor');

function run(command: string, args: string[], cwd: string): string {
  return execFileSync(command, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
}

run('pnpm', ['run', 'build'], root);
rmSync(vendor, { recursive: true, force: true });
mkdirSync(vendor, { recursive: true });
run('npm', ['pack', '--pack-destination', vendor], root);
const packed = readdirSync(vendor).find((name) => name.endsWith('.tgz'));
if (packed === undefined) throw new Error('npm pack produced no tarball');
renameSync(join(vendor, packed), join(vendor, 'docstudio.tgz'));
rmSync(join(app, 'node_modules', 'docstudio'), { recursive: true, force: true });
run('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts', '--no-package-lock'], app);
process.stdout.write(`installed the packed docstudio tarball into ${app}\n`);
