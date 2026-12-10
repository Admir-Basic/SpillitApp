#!/usr/bin/env node
/**
 * `pnpm apk` — local Android release APK for testing (no EAS account needed).
 *   1. expo prebuild -p android --clean  (android/ is generated and gitignored — CNG)
 *   2. gradlew assembleRelease           (signed with the debug keystore → installable, not for the stores)
 *   3. copies the APK to dist/spillit-<version>-<variant>.apk
 *
 * The API URL is baked in at build time from EXPO_PUBLIC_API_URL (.env). Use the PC's LAN IP so phones
 * on the same Wi-Fi and emulators can reach it. Cloud alternative: `pnpm apk:eas` (EAS preview profile).
 * Requires JDK 17 and the Android SDK (ANDROID_HOME).
 *
 * Windows: native (CMake/ninja) builds break on paths > 260 chars, so when the project lives in a long path the
 * build runs in a short staging copy (APK_BUILD_DIR, default C:\sm): sources are copied over, `pnpm install`
 * relinks node_modules from the pnpm store (fast), and the APK is copied back. The staging dir is reused.
 * ABIs default to arm64-v8a (phones) + x86_64 (emulator); override with APK_ABIS.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const env = { ...process.env, APP_VARIANT: process.env.APP_VARIANT ?? 'preview', NODE_ENV: 'production' };
const abis = process.env.APK_ABIS ?? 'arm64-v8a,x86_64';

try {
  process.loadEnvFile(join(root, '.env'));
  env.EXPO_PUBLIC_API_URL ??= process.env.EXPO_PUBLIC_API_URL;
} catch {
  // no .env
}
console.log(`[apk] variant=${env.APP_VARIANT} abis=${abis} api=${env.EXPO_PUBLIC_API_URL ?? '(default http://localhost:4000)'}`);

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: isWin, env });
  if (r.status !== 0) {
    console.error(`[apk] ${cmd} ${args.join(' ')} failed`);
    process.exit(r.status ?? 1);
  }
}

// ── Where to build ──
const SKIP = new Set(['node_modules', 'android', 'ios', 'dist', '.git', '.expo', 'web-build']);
let buildRoot = root;
if (isWin && root.length > 12) {
  buildRoot = process.env.APK_BUILD_DIR ?? 'C:\\sm';
  console.log(`[apk] staging copy → ${buildRoot}`);
  mkdirSync(buildRoot, { recursive: true });
  // Mirror sources (robocopy: node's cpSync crashes across drives on Windows). Excluded dirs are left alone
  // in the staging copy, so its node_modules and native build caches survive between builds.
  const r = spawnSync('robocopy', [root, buildRoot, '/MIR', '/XD', ...SKIP, '/NFL', '/NDL', '/NJH', '/NJS', '/NP'], { stdio: 'inherit' });
  if ((r.status ?? 16) >= 8) {
    console.error('[apk] robocopy failed');
    process.exit(1);
  }
  run('pnpm', ['install', '--frozen-lockfile'], buildRoot);
}

run('pnpm', ['exec', 'expo', 'prebuild', '-p', 'android', '--clean', '--no-install'], buildRoot);

// Use the newest SDK CMake (≥ 3.31 ships ninja 1.12, which handles long Windows paths) for every native module.
const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
if (sdk) {
  const cmakeRoot = join(sdk, 'cmake');
  const versions = existsSync(cmakeRoot) ? readdirSync(cmakeRoot).filter((v) => /^\d+\.\d+/.test(v)) : [];
  const newest = versions.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).at(-1);
  const esc = (p) => p.replace(/\\/g, '\\\\').replace(/:/g, '\\:');
  const lines = [`sdk.dir=${esc(sdk)}`];
  if (newest) lines.push(`cmake.dir=${esc(join(cmakeRoot, newest))}`);
  writeFileSync(join(buildRoot, 'android', 'local.properties'), `${lines.join('\n')}\n`);
  console.log(`[apk] cmake ${newest ?? '(AGP default)'}`);
}
run(join(buildRoot, 'android', isWin ? 'gradlew.bat' : 'gradlew'), ['assembleRelease', '--console=plain', `-PreactNativeArchitectures=${abis}`], join(buildRoot, 'android'));

const apk = join(buildRoot, 'android/app/build/outputs/apk/release/app-release.apk');
if (!existsSync(apk)) {
  console.error(`[apk] ${apk} not found`);
  process.exit(1);
}
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
mkdirSync(join(root, 'dist'), { recursive: true });
const out = join(root, `dist/spillit-${version}-${env.APP_VARIANT}.apk`);
copyFileSync(apk, out);
console.log(`[apk] ${out}`);
