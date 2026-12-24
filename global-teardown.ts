import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { mealieBaseUrl, mealieComposeProject } from './src/config/config';

const execFileAsync = promisify(execFile);
const composeFile = join(__dirname, 'environment', 'docker-compose.yml');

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

export default async function globalTeardown(): Promise<void> {
  const port = new URL(mealieBaseUrl).port || '80';
  try {
    const { stdout, stderr } = await execFileAsync('docker', [
      'compose', '-p', mealieComposeProject, '-f', composeFile,
      'down', '-v',
    ], {
      cwd: __dirname,
      windowsHide: true,
      env: { ...process.env, MEALIE_BASE_URL: mealieBaseUrl, MEALIE_HOST_PORT: port },
    });
    logProcessOutput(stdout, stderr);
  } catch (error) {
    const failedStdout = typeof error === 'object' && error !== null ? Reflect.get(error, 'stdout') : undefined;
    const failedStderr = typeof error === 'object' && error !== null ? Reflect.get(error, 'stderr') : undefined;
    logProcessOutput(failedStdout, failedStderr);
    if (error instanceof Error) {
      throw new Error(`Failed to stop Mealie test environment via docker compose down: ${error.message}`);
    }
    throw new Error('Failed to stop Mealie test environment via docker compose down.');
  }
}
