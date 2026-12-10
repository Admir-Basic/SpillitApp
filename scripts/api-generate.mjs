#!/usr/bin/env node
/**
 * `pnpm api:generate` (PLAN.md §13.2):
 *   1. orval: OpenAPI spec -> src/api/generated/ (TanStack Query hooks + zod schemas)
 *   2. copy ../spillit-backend/contracts/socket-events.ts -> src/api/generated/socket-events.ts
 * Missing backend files are skipped with a warning (exit code 0), so this never blocks a fresh checkout.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const backendContracts = resolve(root, '../spillit-backend/contracts');
const generatedDir = join(root, 'src/api/generated');

// Pick up API_SPEC_URL from .env if present (shell env wins).
try {
  process.loadEnvFile(join(root, '.env'));
} catch {
  // no .env — fine
}

let failed = false;

// 1. orval
const specUrl = process.env.API_SPEC_URL?.trim();
const localSpec = join(backendContracts, 'openapi.json');

if (!specUrl && !existsSync(localSpec)) {
  console.warn(`[api:generate] No API_SPEC_URL and ${localSpec} not found — skipping orval.`);
} else {
  console.log(`[api:generate] orval <- ${specUrl || localSpec}`);
  const result = spawnSync('pnpm', ['exec', 'orval', '--config', './orval.config.ts'], {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: process.env,
  });
  if (result.status !== 0) {
    console.error('[api:generate] orval failed.');
    failed = true;
  }
}

// 2. socket events
const socketSrc = join(backendContracts, 'socket-events.ts');
const socketDest = join(generatedDir, 'socket-events.ts');

if (existsSync(socketSrc)) {
  mkdirSync(generatedDir, { recursive: true });
  copyFileSync(socketSrc, socketDest);
  console.log(`[api:generate] copied socket-events.ts -> ${socketDest}`);
} else {
  console.warn(`[api:generate] ${socketSrc} not found — skipping socket events copy.`);
}

process.exit(failed ? 1 : 0);
