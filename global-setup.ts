import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mealieImage, runCompose, runDocker } from './environment/docker';
import { mealieBaseUrl } from './src/config/config';
import { initializeMealieAdmin } from './src/fixtures/auth.fixture';
import globalTeardown from './global-teardown';

// retrieve Mealie imageID  and version
async function getMealieImageDetails(): Promise<{ imageId: string; mealieVersion: string }> {
  const containerId = await runCompose(['ps', '-q', 'mealie']);
  const imageId = await runDocker(['inspect', '--format', '{{.Image}}', containerId]);
  if (!imageId) {
    throw new Error('Could not identify the Mealie image used by the container.');
  }

  // The version label is optional; report it as unavailable if it cannot be read.
  let mealieVersion = 'unavailable';
  try {
    const version = await runDocker([
      'image',
      'inspect',
      '--format',
      '{{with .Config.Labels}}{{index . "org.opencontainers.image.version"}}{{end}}',
      imageId,
    ]);
    mealieVersion = version || 'unavailable';
  } catch (error) {
    console.warn(
      `Could not read Mealie image metadata: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  return { imageId, mealieVersion };
}

async function startMealie(): Promise<void> {
  console.log(`Pulling and starting Mealie image ${mealieImage} (timeout: 120 seconds).`);
  await runCompose([
    'up',
    '-d',
    '--pull',
    'always',
    '--wait',
    '--wait-timeout',
    '120',
    'mealie',
  ]);
}

async function verifyPortMapping(): Promise<void> {
  const expectedPort = `127.0.0.1:${new URL(mealieBaseUrl).port || '80'}`;
  const actualPort = await runCompose(['port', 'mealie', '9000']);

  if (actualPort !== expectedPort) {
    throw new Error(
      `Mealie port mapping mismatch: expected ${expectedPort}, received ${actualPort || '(none)'}.`,
    );
  }
}

async function verifyHostAccess(): Promise<void> {
  const healthUrl = `${mealieBaseUrl}/api/app/about`;
  try {
    const response = await fetch(healthUrl, {
      signal: AbortSignal.timeout(5_000),
      redirect: 'manual',
    });
    await response.body?.cancel();
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Mealie host readiness check failed at ${healthUrl}: ${message}`,
      { cause: error },
    );
  }
}

export default async function globalSetup(): Promise<void> {
  const runDetailsDirectory = join(__dirname, 'test-results');
  const runDetails = {
    selectedImage: mealieImage,
    imageId: 'unavailable',
    mealieVersion: 'unavailable',
    startupStatus: 'unavailable',
    startupError: '',
  };
  const writeRunDetails = (): void => {
    writeFileSync(
      join(runDetailsDirectory, 'mealie-run.json'),
      `${JSON.stringify(runDetails, null, 2)}\n`,
    );
  };
  mkdirSync(runDetailsDirectory, { recursive: true });

  try {
    // Reset only the configured disposable Compose project and its test-data volume.
    await globalTeardown();
    await startMealie();

    // Latest/nightly tags can move, so record the image actually used by the container.
    Object.assign(runDetails, await getMealieImageDetails());
    console.log(`Mealie version: ${runDetails.mealieVersion} (image ID: ${runDetails.imageId})`);

    await verifyPortMapping();
    await verifyHostAccess();
    console.log(`Mealie is ready at ${mealieBaseUrl}`);
    runDetails.startupStatus = 'ready';
  } catch (error) {
    runDetails.startupStatus = 'failed';
    runDetails.startupError = error instanceof Error ? error.message : String(error);
    throw error;
  } finally {
    writeRunDetails();
  }
  // Startup status describes server readiness; admin failures still trigger Playwright's global teardown.
  await initializeMealieAdmin();
}
