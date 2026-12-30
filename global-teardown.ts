import { runCompose } from './environment/docker';

export default async function globalTeardown(): Promise<void> {
  await runCompose(['down', '-v']);
}
