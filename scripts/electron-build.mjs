import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function runBin(binName, args, extraEnv = {}) {
  const isWin = process.platform === 'win32';
  const localBin = path.join(
    rootDir,
    'node_modules',
    '.bin',
    isWin ? `${binName}.cmd` : binName
  );

  if (!fs.existsSync(localBin)) {
    throw new Error(`Missing local binary: ${localBin}. Run npm install first.`);
  }

  const result = spawnSync(localBin, args, {
    cwd: rootDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      ...extraEnv,
    },
    shell: isWin,
  });

  if (result.error) {
    throw result.error;
  }
  if (typeof result.status === 'number' && result.status !== 0) {
    process.exit(result.status);
  }
}

const builderArgs = process.argv.slice(2);

console.log('[electron-build] Building renderer bundle with relative asset paths...');
runBin('vite', ['build'], { ELECTRON_BUILD: 'true' });

const builtIndex = path.join(rootDir, 'dist', 'index.html');
if (!fs.existsSync(builtIndex)) {
  console.error('[electron-build] Expected dist/index.html was not produced.');
  process.exit(1);
}

console.log(
  `[electron-build] Packaging native Electron app with electron-builder ${builderArgs.join(' ')}...`
);
runBin('electron-builder', ['--config', 'electron-builder.yml', ...builderArgs]);
