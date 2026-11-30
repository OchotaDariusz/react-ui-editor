import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DEV_PORT = Number(process.env.PORT) || 3000;
const DEV_URL = `http://localhost:${DEV_PORT}`;
const HEALTH_URL = `http://127.0.0.1:${DEV_PORT}/api/health`;

async function isServerHealthy() {
  try {
    const res = await fetch(HEALTH_URL, { signal: AbortSignal.timeout(1200) });
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForServer(timeoutMs = 30000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (await isServerHealthy()) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return false;
}

async function main() {
  const isWin = process.platform === 'win32';
  let devServerProc = null;

  if (!(await isServerHealthy())) {
    const tsxBin = path.join(
      rootDir,
      'node_modules',
      '.bin',
      isWin ? 'tsx.cmd' : 'tsx'
    );
    console.log(`[electron-dev] Starting dev server on ${DEV_URL}...`);
    devServerProc = spawn(tsxBin, ['server.ts'], {
      cwd: rootDir,
      stdio: 'inherit',
      env: { ...process.env, PORT: String(DEV_PORT) },
      shell: isWin,
    });

    const ready = await waitForServer();
    if (!ready) {
      console.error(`[electron-dev] Timed out waiting for ${HEALTH_URL}`);
      devServerProc.kill();
      process.exit(1);
    }
  } else {
    console.log(`[electron-dev] Reusing running dev server at ${DEV_URL}`);
  }

  const electronBin = path.join(
    rootDir,
    'node_modules',
    '.bin',
    isWin ? 'electron.cmd' : 'electron'
  );
  if (!fs.existsSync(electronBin)) {
    console.error('[electron-dev] Electron binary not found. Run npm install first.');
    if (devServerProc) devServerProc.kill();
    process.exit(1);
  }

  const electronProc = spawn(electronBin, ['.'], {
    cwd: rootDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      ELECTRON_START_URL: DEV_URL,
    },
    shell: isWin,
  });

  const cleanup = () => {
    if (devServerProc && !devServerProc.killed) {
      devServerProc.kill();
    }
  };

  electronProc.on('exit', (code) => {
    cleanup();
    process.exit(code ?? 0);
  });

  process.on('SIGINT', () => {
    cleanup();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    cleanup();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error('[electron-dev] Fatal error:', err);
  process.exit(1);
});
