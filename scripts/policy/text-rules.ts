import { lineOf } from './lib.js';

const EM_DASH = String.fromCharCode(0x2014);

export interface TextFinding {
  readonly line: number;
  readonly detail: string;
}

const LEGACY_NAME_PARTS = ['docu', 'ment'] as const;
const LEGACY_NAME = new RegExp(
  `${LEGACY_NAME_PARTS.join('')}[\\s_-]?${['stu', 'dio'].join('')}`,
  'i',
);

export function findLegacyName(text: string): TextFinding[] {
  const findings: TextFinding[] = [];
  text.split('\n').forEach((content, i) => {
    if (LEGACY_NAME.test(content)) findings.push({ line: i + 1, detail: 'previous project name' });
  });
  return findings;
}

export function findEmDashes(text: string): TextFinding[] {
  const findings: TextFinding[] = [];
  let index = text.indexOf(EM_DASH);
  while (index !== -1) {
    findings.push({ line: lineOf(text, index), detail: 'em dash character' });
    index = text.indexOf(EM_DASH, index + 1);
  }
  return findings;
}

const WORDS = [
  ['cla', 'ude'],
  ['anthr', 'opic'],
  ['chat', 'gpt'],
  ['open', 'ai'],
  ['copi', 'lot'],
  ['gem', 'ini'],
].map((parts) => parts.join(''));

const ATTRIBUTION_PATTERNS: readonly RegExp[] = [
  new RegExp(`\\b(${WORDS.join('|')})\\b`, 'i'),
  /\bLLMs?\b/,
  /\blarge language models?\b/i,
  /\bAI\b/,
  /\bA\.I\.\b/,
  /\bai[- ](generated|assisted|authored|written)\b/i,
  /\b(generated|written|created|authored) (by|with|using) (an? )?(ai|bot|model|assistant)\b/i,
  /co-authored-by\s*:/i,
];

function stripAllowedTokens(text: string): string {
  const dir = ['.cla', 'ude'].join('');
  const file = ['CLA', 'UDE.md'].join('');
  const envPrefix = ['CLA', 'UDE_'].join('');
  return text
    .replaceAll(`${dir}/`, '')
    .replaceAll(dir, '')
    .replaceAll(file, '')
    .replace(new RegExp(`${envPrefix}[A-Z_]+`, 'g'), '');
}

export function findAttribution(text: string): TextFinding[] {
  const cleaned = stripAllowedTokens(text);
  const findings: TextFinding[] = [];
  const lines = cleaned.split('\n');
  lines.forEach((content, i) => {
    for (const pattern of ATTRIBUTION_PATTERNS) {
      const match = pattern.exec(content);
      if (match) {
        findings.push({ line: i + 1, detail: `prohibited reference "${match[0]}"` });
        break;
      }
    }
  });
  return findings;
}

const SECRET_PATTERNS: readonly { readonly name: string; readonly pattern: RegExp }[] = [
  {
    name: 'private key block',
    pattern: /-----BEGIN (RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/,
  },
  { name: 'AWS access key id', pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'GitHub token', pattern: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/ },
  { name: 'GitHub fine-grained token', pattern: /\bgithub_pat_[A-Za-z0-9_]{40,}\b/ },
  { name: 'Slack token', pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/ },
  { name: 'npm token', pattern: /\bnpm_[A-Za-z0-9]{36}\b/ },
  {
    name: 'hard-coded credential assignment',
    pattern: /\b(api[_-]?key|secret|password|token)\s*[:=]\s*['"][A-Za-z0-9+/_-]{24,}['"]/i,
  },
];

export function findSecrets(text: string): TextFinding[] {
  const findings: TextFinding[] = [];
  const lines = text.split('\n');
  lines.forEach((content, i) => {
    for (const { name, pattern } of SECRET_PATTERNS) {
      if (pattern.test(content)) findings.push({ line: i + 1, detail: name });
    }
  });
  return findings;
}
