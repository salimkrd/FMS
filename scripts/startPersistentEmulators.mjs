import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';

const projectRoot = process.cwd();
const relDataDir = '.firebase/emulator-data';
const absDataDir = resolve(projectRoot, relDataDir);
const metaFile = resolve(absDataDir, 'firebase-export-metadata.json');

mkdirSync(absDataDir, { recursive: true });

const args = [
  'emulators:start',
  '--project',
  'demo-sahithyolsav-2025',
  `--export-on-exit=${relDataDir}`,
];

if (existsSync(metaFile)) {
  args.push(`--import=${relDataDir}`);
  console.log(`[Emulators] Importing persisted local state from ${relDataDir}`);
} else {
  console.log(`[Emulators] Starting fresh emulator; data will export to ${relDataDir} on clean exit.`);
}

const localBin = process.platform === 'win32' ? '.\\node_modules\\.bin\\firebase.cmd' : './node_modules/.bin/firebase';
const hasLocalBin = existsSync(resolve(projectRoot, localBin));
const bin = hasLocalBin ? localBin : (process.platform === 'win32' ? 'npx.cmd' : 'npx');
const spawnArgs = hasLocalBin ? args : ['-y', 'firebase-tools', ...args];

const child = spawn(bin, spawnArgs, {
  cwd: projectRoot,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
