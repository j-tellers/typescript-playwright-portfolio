import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { mealieBaseUrl, mealieComposeProject } from '../src/config/config';

const execFileAsync = promisify(execFile);
const repositoryRoot = join(__dirname, '..');
export const mealieImage = process.env.MEALIE_IMAGE || 'ghcr.io/mealie-recipes/mealie:latest';

export async function runDocker(args: string[]): Promise<string> {
  try {
    const { stdout, stderr } = await execFileAsync('docker', args, {
      cwd: repositoryRoot,
      windowsHide: true,
      env: {
        ...process.env,
        MEALIE_IMAGE: mealieImage,
        MEALIE_BASE_URL: mealieBaseUrl,
        MEALIE_HOST_PORT: new URL(mealieBaseUrl).port || '80',
      },
    });
    const trimmedStderr = stderr.trim();

    if (trimmedStderr) {
      console.error(trimmedStderr);
    }

    return stdout.trim();
  } catch (error) {
    if (error instanceof Error) {
      if ('stdout' in error && typeof error.stdout === 'string' && error.stdout.trim()) {
        console.log(error.stdout.trim());
      }
      if ('stderr' in error && typeof error.stderr === 'string' && error.stderr.trim()) {
        console.error(error.stderr.trim());
      }
    }
    throw error;
  }
}

export async function runCompose(args: string[]): Promise<string> {
  return runDocker([
    'compose',
    '-p',
    mealieComposeProject,
    '-f',
    join(repositoryRoot, 'environment', 'docker-compose.yml'),
    ...args,
  ]);
}
