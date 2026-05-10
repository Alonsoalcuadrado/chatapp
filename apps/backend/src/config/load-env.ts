import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const envPaths = [
  resolve(process.cwd(), '../../.env'),
  resolve(process.cwd(), '.env')
];

for (const envPath of envPaths) {
  if (existsSync(envPath)) {
    loadEnvFile(envPath);
    break;
  }
}

function loadEnvFile(envPath: string): void {
  const content = readFileSync(envPath, 'utf8');

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const separatorIndex = trimmed.indexOf('=');

    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim().replace(/^['"]|['"]$/g, '');

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}
