import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { initializeMealieAdmin } from './src/fixtures/auth.fixture';
import globalTeardown from './global-teardown';

const execFileAsync = promisify(execFile);
const startAndWaitScript = join(__dirname, 'environment', 'scripts', 'start-and-wait.ps1');

function logProcessOutput(stdout: unknown, stderr: unknown): void {
  const normalizeOutput = (value: unknown): string => {
    if (typeof value === 'string') return value.trim();
    if (Buffer.isBuffer(value)) return value.toString('utf8').trim();
    return '';
  };

  const trimmedStdout = normalizeOutput(stdout);
  const trimmedStderr = normalizeOutput(stderr);
  if (trimmedStdout) console.log(trimmedStdout);
  if (trimmedStderr) console.error(trimmedStderr);
}

export default async function globalSetup(): Promise<void> {
  await globalTeardown();
  try {
    const { stdout, stderr } = await execFileAsync('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-File',
      startAndWaitScript,
    ], { cwd: __dirname, windowsHide: true });
    logProcessOutput(stdout, stderr);
  } catch (error) {
    const failedStdout = typeof error === 'object' && error !== null ? Reflect.get(error, 'stdout') : undefined;
    const failedStderr = typeof error === 'object' && error !== null ? Reflect.get(error, 'stderr') : undefined;
    logProcessOutput(failedStdout, failedStderr);
    if (error instanceof Error) {
      throw new Error(`Failed to start Mealie test environment via start-and-wait.ps1: ${error.message}`);
    }
    throw new Error('Failed to start Mealie test environment via start-and-wait.ps1.');
  }
  await initializeMealieAdmin();
}
